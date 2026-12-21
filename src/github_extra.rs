//! Extra GitHub endpoints for v0.2: contribution calendar, user search,
//! and repository detail. Mirrors the header/error conventions of
//! `github.rs` without modifying it.

use std::collections::HashMap;

use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION, USER_AGENT};
use serde::de::DeserializeOwned;

use crate::error::AppError;
use crate::github::{validate_username, GitHubClient};
use crate::models::Repo;
use crate::models_extra::{
    CommitInfo, ContributionDay, Contributions, Contributor, ReleaseInfo, RepoDetail,
    RepoLanguage, UserSearch,
};

const ACCEPT_JSON: &str = "application/vnd.github+json";
const ACCEPT_HTML: &str = "text/html";
const API_VERSION_VALUE: &str = "2022-11-28";

impl GitHubClient {
    /// Contribution calendar for a user, parsed from the public HTML
    /// fragment GitHub serves at `/users/{user}/contributions`.
    pub async fn contributions(&self, user: &str) -> Result<Contributions, AppError> {
        validate_username(user)?;
        let url = format!("https://github.com/users/{user}/contributions");
        let html = self.get_text(&url, ACCEPT_HTML).await?;
        Ok(parse_contributions(user, &html))
    }

    /// Search GitHub users (`GET /search/users`), first 8 matches.
    pub async fn search_users(&self, q: &str) -> Result<UserSearch, AppError> {
        let q = q.trim();
        if q.is_empty() || q.chars().count() > 100 || q.chars().any(char::is_control) {
            return Err(AppError::InvalidInput(
                "Kata kunci pencarian harus 1-100 karakter tanpa karakter kontrol".to_string(),
            ));
        }
        let url = format!(
            "{}/search/users?q={}&per_page=8",
            self.base_url,
            encode_query_component(q)
        );
        self.get_json_extra(&url).await
    }

    /// Repository detail: repo, language breakdown, contributors,
    /// latest release, and recent commits, fetched in parallel.
    /// Sub-resources degrade to empty/`None` instead of failing the
    /// whole detail (empty repos answer 409/204 on some of them).
    pub async fn repo_detail(&self, owner: &str, name: &str) -> Result<RepoDetail, AppError> {
        validate_username(owner)?;
        validate_repo_name(name)?;

        let base = format!("{}/repos/{owner}/{name}", self.base_url);
        let languages_url = format!("{base}/languages");
        let contributors_url = format!("{base}/contributors?per_page=10");
        let releases_url = format!("{base}/releases?per_page=1");
        let commits_url = format!("{base}/commits?per_page=5");
        let (repo, languages, contributors, latest_release, recent_commits) = tokio::try_join!(
            self.get_json_extra::<Repo>(&base),
            self.languages(&languages_url),
            self.contributors(&contributors_url),
            self.latest_release(&releases_url),
            self.recent_commits(&commits_url),
        )?;

        Ok(RepoDetail {
            repo,
            languages,
            contributors,
            latest_release,
            recent_commits,
        })
    }

    async fn languages(&self, url: &str) -> Result<Vec<RepoLanguage>, AppError> {
        let value: serde_json::Value = match self.get_json_extra(url).await {
            Ok(v) => v,
            Err(_) => return Ok(Vec::new()),
        };
        let Some(object) = value.as_object() else {
            return Ok(Vec::new());
        };
        let total: u64 = object.values().filter_map(|v| v.as_u64()).sum();
        let mut languages: Vec<RepoLanguage> = object
            .iter()
            .filter_map(|(language, bytes)| {
                let bytes = bytes.as_u64()?;
                let percent = if total > 0 {
                    ((bytes as f64 * 10000.0) / total as f64).round() / 100.0
                } else {
                    0.0
                };
                Some(RepoLanguage {
                    language: language.clone(),
                    bytes,
                    percent,
                })
            })
            .collect();
        languages.sort_by(|a, b| {
            b.bytes
                .cmp(&a.bytes)
                .then_with(|| a.language.cmp(&b.language))
        });
        Ok(languages)
    }

    async fn contributors(&self, url: &str) -> Result<Vec<Contributor>, AppError> {
        let value: serde_json::Value = match self.get_json_extra(url).await {
            Ok(v) => v,
            Err(_) => return Ok(Vec::new()),
        };
        let Some(items) = value.as_array() else {
            return Ok(Vec::new());
        };
        Ok(items
            .iter()
            .filter_map(|item| serde_json::from_value::<Contributor>(item.clone()).ok())
            .collect())
    }

    async fn latest_release(&self, url: &str) -> Result<Option<ReleaseInfo>, AppError> {
        let releases: Vec<ReleaseInfo> = match self.get_json_extra(url).await {
            Ok(v) => v,
            Err(_) => return Ok(None),
        };
        Ok(releases.into_iter().next())
    }

    async fn recent_commits(&self, url: &str) -> Result<Vec<CommitInfo>, AppError> {
        let value: serde_json::Value = match self.get_json_extra(url).await {
            Ok(v) => v,
            Err(_) => return Ok(Vec::new()),
        };
        let Some(items) = value.as_array() else {
            return Ok(Vec::new());
        };
        Ok(items.iter().filter_map(parse_commit).collect())
    }

    fn extra_headers(&self, accept: &str) -> Result<HeaderMap, AppError> {
        let mut headers = HeaderMap::new();
        headers.insert(
            ACCEPT,
            HeaderValue::from_str(accept).unwrap_or_else(|_| HeaderValue::from_static(ACCEPT_JSON)),
        );
        let user_agent = format!("github-dashboard-rust/{}", env!("CARGO_PKG_VERSION"));
        if let Ok(value) = HeaderValue::from_str(&user_agent) {
            headers.insert(USER_AGENT, value);
        }
        headers.insert(
            "x-github-api-version",
            HeaderValue::from_static(API_VERSION_VALUE),
        );

        if let Some(token) = &self.token {
            let mut value = HeaderValue::from_str(&format!("Bearer {token}")).map_err(|_| {
                // Never echo the token itself in an error message.
                AppError::Internal("invalid GitHub token format".to_string())
            })?;
            value.set_sensitive(true);
            headers.insert(AUTHORIZATION, value);
        }

        Ok(headers)
    }

    async fn get_json_extra<T: DeserializeOwned>(&self, url: &str) -> Result<T, AppError> {
        let response = self
            .http
            .get(url)
            .headers(self.extra_headers(ACCEPT_JSON)?)
            .send()
            .await?;
        let status = response.status();
        if status.is_success() {
            return Ok(response.json::<T>().await?);
        }
        Err(map_status(status.as_u16()))
    }

    async fn get_text(&self, url: &str, accept: &str) -> Result<String, AppError> {
        let response = self
            .http
            .get(url)
            .headers(self.extra_headers(accept)?)
            .send()
            .await?;
        let status = response.status();
        if status.is_success() {
            return Ok(response.text().await?);
        }
        Err(map_status(status.as_u16()))
    }
}

/// Map an HTTP status to an error by status only; response bodies are
/// never echoed to API consumers.
fn map_status(code: u16) -> AppError {
    match code {
        404 => AppError::NotFound("Data GitHub tidak ditemukan".to_string()),
        403 | 429 => AppError::RateLimited("Batas permintaan API GitHub tercapai, coba lagi nanti".to_string()),
        other => AppError::Upstream(format!("API GitHub membalas status {other}")),
    }
}

fn validate_repo_name(name: &str) -> Result<(), AppError> {
    let valid = !name.is_empty()
        && name.len() <= 100
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'));
    if valid {
        Ok(())
    } else {
        Err(AppError::InvalidInput(
            "Nama repositori harus 1-100 karakter: huruf, angka, titik, garis bawah, atau tanda hubung"
                .to_string(),
        ))
    }
}

/// Percent-encode a query component: unreserved characters pass
/// through, everything else becomes `%XX` of its UTF-8 bytes.
fn encode_query_component(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

fn parse_commit(item: &serde_json::Value) -> Option<CommitInfo> {
    let sha_full = item.get("sha")?.as_str()?;
    let sha: String = sha_full.chars().take(7).collect();
    let commit = item.get("commit");
    let message = commit
        .and_then(|c| c.get("message"))
        .and_then(|m| m.as_str())
        .unwrap_or("")
        .lines()
        .next()
        .unwrap_or("")
        .trim()
        .to_string();
    let author = commit.and_then(|c| c.get("author"));
    let author_name = author
        .and_then(|a| a.get("name"))
        .and_then(|n| n.as_str())
        .or_else(|| {
            item.get("author")
                .and_then(|a| a.get("login"))
                .and_then(|l| l.as_str())
        })
        .unwrap_or("Unknown")
        .to_string();
    let date = author
        .and_then(|a| a.get("date"))
        .and_then(|d| d.as_str())
        .unwrap_or("")
        .to_string();
    Some(CommitInfo {
        sha,
        message,
        html_url: item
            .get("html_url")
            .and_then(|u| u.as_str())
            .unwrap_or("")
            .to_string(),
        author_name,
        date,
    })
}

/// Parse the contribution-calendar HTML fragment into days sorted by
/// date. Cells are `<td data-date="YYYY-MM-DD" id="contribution-day-
/// component-W-D" data-level="0..4">`; counts come from the matching
/// `<tool-tip for="ID">N contributions on ...</tool-tip>`.
pub fn parse_contributions(user: &str, html: &str) -> Contributions {
    let counts = parse_tooltips(html);
    let mut by_date: HashMap<String, ContributionDay> = HashMap::new();

    let mut rest = html;
    while let Some(start) = rest.find("<td") {
        let after = &rest[start..];
        let Some(end) = after.find('>') else { break };
        let tag = &after[..end];
        rest = &after[end..];

        let Some(date) = extract_attr(tag, "data-date") else {
            continue;
        };
        if !is_iso_date(&date) {
            continue;
        }
        let level = extract_attr(tag, "data-level")
            .and_then(|v| v.parse::<u8>().ok())
            .unwrap_or(0)
            .min(4);
        let count = extract_attr(tag, "id")
            .and_then(|id| counts.get(&id).copied())
            .unwrap_or(0);
        by_date.insert(
            date.clone(),
            ContributionDay {
                date,
                count,
                level,
            },
        );
    }

    let mut days: Vec<ContributionDay> = by_date.into_values().collect();
    days.sort_by(|a, b| a.date.cmp(&b.date));
    let total = days.iter().map(|d| d.count).sum();
    Contributions {
        user: user.to_string(),
        total,
        days,
    }
}

/// Map tooltip target id -> contribution count.
fn parse_tooltips(html: &str) -> HashMap<String, u64> {
    let mut counts = HashMap::new();
    let mut rest = html;
    while let Some(start) = rest.find("<tool-tip") {
        let after = &rest[start..];
        let Some(tag_end) = after.find('>') else { break };
        let tag = &after[..tag_end];
        let body = &after[tag_end + 1..];
        let Some(body_end) = body.find("</tool-tip>") else {
            break;
        };
        if let Some(id) = extract_attr(tag, "for") {
            counts.insert(id, parse_tooltip_count(&body[..body_end]));
        }
        rest = &body[body_end..];
    }
    counts
}

fn parse_tooltip_count(text: &str) -> u64 {
    let text = text.trim();
    if text.starts_with("No contributions") {
        return 0;
    }
    // "1 contribution on ..." / "N contributions on ..." (N may carry
    // thousands separators).
    text.split_whitespace()
        .next()
        .map(|first| first.replace(',', ""))
        .and_then(|first| first.parse::<u64>().ok())
        .unwrap_or(0)
}

/// Extract `name="value"` (or single-quoted) from a tag fragment.
fn extract_attr(tag: &str, name: &str) -> Option<String> {
    let mut search = tag;
    loop {
        let idx = search.find(name)?;
        let before_ok = idx == 0
            || search[..idx]
                .chars()
                .next_back()
                .is_some_and(|c| c.is_whitespace());
        let after = &search[idx + name.len()..];
        if before_ok {
            if let Some(rest) = after.strip_prefix('=') {
                let mut chars = rest.chars();
                if let Some(quote @ ('"' | '\'')) = chars.next() {
                    let value = &rest[quote.len_utf8()..];
                    if let Some(end) = value.find(quote) {
                        return Some(value[..end].to_string());
                    }
                }
            }
        }
        search = &search[idx + name.len()..];
    }
}

fn is_iso_date(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && bytes
            .iter()
            .enumerate()
            .all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
}

#[cfg(test)]
mod tests {
    use super::{encode_query_component, parse_contributions};

    const SAMPLE: &str = r#"
<table><tbody><tr>
<td tabindex="0" data-ix="2" aria-selected="false" data-date="2026-12-16" id="contribution-day-component-50-3" data-level="2" class="ContributionCalendar-day"></td>
<tool-tip popover="manual" id="tooltip-1" for="contribution-day-component-50-3">5 contributions on December 16th.</tool-tip>
<td data-date="2026-12-14" id="contribution-day-component-50-1" data-level="0"></td>
<tool-tip for="contribution-day-component-50-1">No contributions on December 14th.</tool-tip>
<td data-level="1" id="contribution-day-component-50-2" data-date="2026-12-15"></td>
<tool-tip for="contribution-day-component-50-2">1 contribution on December 15th.</tool-tip>
<td data-date="2026-12-17" id="contribution-day-component-50-4" data-level="4"></td>
<tool-tip for="contribution-day-component-50-4">1,234 contributions on December 17th.</tool-tip>
<td class="ContributionCalendar-label">Dec</td>
</tr></tbody></table>"#;

    #[test]
    fn parses_counts_levels_and_sorts_by_date() {
        let parsed = parse_contributions("keika-sy", SAMPLE);
        assert_eq!(parsed.user, "keika-sy");
        assert_eq!(parsed.days.len(), 4);
        let summary: Vec<(&str, u64, u8)> = parsed
            .days
            .iter()
            .map(|d| (d.date.as_str(), d.count, d.level))
            .collect();
        assert_eq!(
            summary,
            vec![
                ("2026-12-14", 0, 0),
                ("2026-12-15", 1, 1),
                ("2026-12-16", 5, 2),
                ("2026-12-17", 1234, 4),
            ]
        );
        assert_eq!(parsed.total, 1240);
    }

    #[test]
    fn empty_html_yields_no_days() {
        let parsed = parse_contributions("someone", "<html></html>");
        assert!(parsed.days.is_empty());
        assert_eq!(parsed.total, 0);
    }

    #[test]
    fn encodes_query_component() {
        assert_eq!(encode_query_component("keika-sy"), "keika-sy");
        assert_eq!(encode_query_component("a b+c/d"), "a%20b%2Bc%2Fd");
        assert_eq!(encode_query_component("usér"), "us%C3%A9r");
    }
}
