use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION, USER_AGENT};
use serde::de::DeserializeOwned;

use crate::error::AppError;
use crate::models::{Activity, Profile, Repo};

const DEFAULT_BASE_URL: &str = "https://api.github.com";
const USER_AGENT_VALUE: &str = "github-dashboard-rust/0.1.0";
const ACCEPT_VALUE: &str = "application/vnd.github+json";
const API_VERSION_VALUE: &str = "2022-11-28";

pub struct GitHubClient {
    pub(crate) http: reqwest::Client,
    pub(crate) token: Option<String>,
    pub(crate) base_url: String,
}

impl GitHubClient {
    pub fn new(token: Option<String>) -> Result<Self, AppError> {
        // reqwest is built with default-features = false + rustls-tls,
        // so there is no implicit default TLS backend to fall back on;
        // the builder below is the supported construction path.
        let http = reqwest::Client::builder()
            .user_agent(USER_AGENT_VALUE)
            .build()
            .map_err(|_| {
                AppError::Internal("failed to build GitHub HTTP client".to_string())
            })?;

        Ok(Self {
            http,
            // Treat a blank token the same as no token.
            token: token.filter(|t| !t.trim().is_empty()),
            base_url: DEFAULT_BASE_URL.to_string(),
        })
    }

    pub async fn profile(&self, user: &str) -> Result<Profile, AppError> {
        validate_username(user)?;
        let url = format!("{}/users/{user}", self.base_url);
        self.get_json(&url).await
    }

    pub async fn repos(&self, user: &str) -> Result<Vec<Repo>, AppError> {
        validate_username(user)?;

        let mut all = Vec::new();
        for page in 1..=3u32 {
            let url = format!(
                "{}/users/{user}/repos?per_page=100&sort=updated&page={page}",
                self.base_url
            );
            let batch: Vec<Repo> = self.get_json(&url).await?;
            let batch_len = batch.len();
            all.extend(batch);
            // A short page means there are no further pages.
            if batch_len < 100 {
                break;
            }
        }
        Ok(all)
    }

    pub async fn activity(&self, user: &str) -> Result<Vec<Activity>, AppError> {
        validate_username(user)?;
        let url = format!(
            "{}/users/{user}/events/public?per_page=30",
            self.base_url
        );
        let mut events: Vec<Activity> = self.get_json(&url).await?;
        sort_activity_desc(&mut events);
        Ok(events)
    }

    fn headers(&self) -> Result<HeaderMap, AppError> {
        let mut headers = HeaderMap::new();
        headers.insert(ACCEPT, HeaderValue::from_static(ACCEPT_VALUE));
        headers.insert(USER_AGENT, HeaderValue::from_static(USER_AGENT_VALUE));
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

    async fn get_json<T: DeserializeOwned>(&self, url: &str) -> Result<T, AppError> {
        let response = self
            .http
            .get(url)
            .headers(self.headers()?)
            .send()
            .await?;

        let status = response.status();
        if status.is_success() {
            // reqwest::Error converts to a generic AppError::Upstream
            // via the From impl in error.rs.
            let value = response.json::<T>().await?;
            return Ok(value);
        }

        // Map by status only: never echo the response body (it may
        // contain details that should not leak to API consumers).
        match status.as_u16() {
            404 => Err(AppError::NotFound(
                "Data GitHub tidak ditemukan".to_string(),
            )),
            403 | 429 => Err(AppError::RateLimited(
                "Batas permintaan API GitHub tercapai, coba lagi nanti".to_string(),
            )),
            code => Err(AppError::Upstream(format!(
                "API GitHub membalas status {code}"
            ))),
        }
    }
}

/// Validate a GitHub username: 1-39 characters, ASCII alphanumeric or
/// single hyphens, and not starting or ending with a hyphen.
pub fn validate_username(user: &str) -> Result<(), AppError> {
    let invalid = || {
        AppError::InvalidInput(
            "Nama pengguna harus 1-39 karakter: huruf, angka, atau tanda hubung tunggal, \
             dan tidak boleh diawali atau diakhiri tanda hubung"
                .to_string(),
        )
    };

    if user.is_empty() || user.len() > 39 {
        return Err(invalid());
    }
    if user.starts_with('-') || user.ends_with('-') {
        return Err(invalid());
    }

    let mut previous_was_hyphen = false;
    for ch in user.chars() {
        if ch == '-' {
            if previous_was_hyphen {
                return Err(invalid());
            }
            previous_was_hyphen = true;
        } else if ch.is_ascii_alphanumeric() {
            previous_was_hyphen = false;
        } else {
            return Err(invalid());
        }
    }

    Ok(())
}

/// Urutkan aktivitas terbaru dulu. API events GitHub tidak menjamin urutan.
pub fn sort_activity_desc(events: &mut [Activity]) {
    events.sort_by(|a, b| b.created_at.cmp(&a.created_at));
}

#[cfg(test)]
mod tests {
    use super::{sort_activity_desc, validate_username};
    use crate::models::{Activity, ActivityRepo};

    #[test]
    fn sorts_activity_newest_first() {
        let mk = |id: &str, at: &str| Activity {
            id: id.to_string(),
            event_type: "PushEvent".to_string(),
            created_at: at.to_string(),
            repo: ActivityRepo { id: 1, name: "a/b".to_string(), url: String::new() },
            payload: None,
        };
        let mut events = vec![
            mk("1", "2026-12-19T10:06:03Z"),
            mk("2", "2026-12-19T10:45:44Z"),
            mk("3", "2026-12-18T09:00:00Z"),
        ];
        sort_activity_desc(&mut events);
        let ids: Vec<&str> = events.iter().map(|e| e.id.as_str()).collect();
        assert_eq!(ids, ["2", "1", "3"]);
    }

    #[test]
    fn accepts_valid_usernames() {
        for user in ["a", "keika-sy", "A1", "a-b-c", "user123", "a1-b2"] {
            assert!(validate_username(user).is_ok(), "expected ok: {user}");
        }
        // Exactly 39 characters is allowed.
        assert!(validate_username(&"a".repeat(39)).is_ok());
    }

    #[test]
    fn rejects_empty_and_too_long_usernames() {
        assert!(validate_username("").is_err());
        assert!(validate_username(&"a".repeat(40)).is_err());
    }

    #[test]
    fn rejects_leading_trailing_and_consecutive_hyphens() {
        for user in ["-bad", "bad-", "-bad-", "-", "a--b"] {
            assert!(validate_username(user).is_err(), "expected err: {user}");
        }
    }

    #[test]
    fn rejects_invalid_characters() {
        for user in ["bad_name", "bad.name", "bad name", "bad/name", "usér", "user!"] {
            assert!(validate_username(user).is_err(), "expected err: {user}");
        }
    }
}
