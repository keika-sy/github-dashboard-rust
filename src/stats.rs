//! Aggregate statistics over a user's repositories.

use std::collections::HashMap;

use crate::models::{LanguageStat, Repo, Stats};

/// Compute aggregate stats for `repos`.
///
/// Sums cover stars, forks, open issues, and watchers. Repositories are
/// classified as original vs. forked, with archived counted separately.
/// Languages are grouped by primary language (repositories without a
/// language are skipped) and sorted by repository count descending, then
/// stars descending. `top_repos` holds up to five repositories ordered by
/// stars descending; ties keep their input order.
pub fn compute_stats(repos: &[Repo]) -> Stats {
    let mut total_stars: u64 = 0;
    let mut total_forks: u64 = 0;
    let mut total_open_issues: u64 = 0;
    let mut total_watchers: u64 = 0;
    let mut original_repos: u64 = 0;
    let mut forked_repos: u64 = 0;
    let mut archived_repos: u64 = 0;

    // language -> (repo count, star sum)
    let mut by_language: HashMap<&str, (u64, u64)> = HashMap::new();

    for repo in repos {
        total_stars = total_stars.saturating_add(repo.stargazers_count);
        total_forks = total_forks.saturating_add(repo.forks_count);
        total_open_issues = total_open_issues.saturating_add(repo.open_issues_count);
        total_watchers = total_watchers.saturating_add(repo.watchers_count);

        if repo.fork {
            forked_repos += 1;
        } else {
            original_repos += 1;
        }
        if repo.archived {
            archived_repos += 1;
        }

        if let Some(language) = repo.language.as_deref() {
            let entry = by_language.entry(language).or_insert((0, 0));
            entry.0 += 1;
            entry.1 = entry.1.saturating_add(repo.stargazers_count);
        }
    }

    let mut languages: Vec<LanguageStat> = by_language
        .into_iter()
        .map(|(language, (repo_count, stars))| LanguageStat {
            language: language.to_string(),
            repos: repo_count,
            stars,
        })
        .collect();
    // Repo count desc, then stars desc; language name asc as a final
    // tie-breaker so the order is deterministic regardless of hash order.
    languages.sort_by(|a, b| {
        b.repos
            .cmp(&a.repos)
            .then_with(|| b.stars.cmp(&a.stars))
            .then_with(|| a.language.cmp(&b.language))
    });

    let mut top_repos: Vec<Repo> = repos.to_vec();
    // Stable sort: equal-star repositories keep their input order.
    top_repos.sort_by(|a, b| b.stargazers_count.cmp(&a.stargazers_count));
    top_repos.truncate(5);

    Stats {
        total_repos: repos.len() as u64,
        total_stars,
        total_forks,
        total_open_issues,
        total_watchers,
        original_repos,
        forked_repos,
        archived_repos,
        languages,
        top_repos,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Build a complete `Repo` literal with neutral defaults, overriding
    /// only the fields a test cares about.
    fn repo(name: &str, language: Option<&str>, stars: u64) -> Repo {
        Repo {
            id: 1,
            name: name.to_string(),
            full_name: format!("octocat/{name}"),
            html_url: format!("https://github.com/octocat/{name}"),
            description: None,
            language: language.map(str::to_string),
            stargazers_count: stars,
            forks_count: 0,
            open_issues_count: 0,
            watchers_count: 0,
            size: 0,
            private: false,
            fork: false,
            archived: false,
            default_branch: "main".to_string(),
            created_at: "2024-01-01T00:00:00Z".to_string(),
            updated_at: "2024-01-02T00:00:00Z".to_string(),
            pushed_at: None,
            topics: Vec::new(),
        }
    }

    #[test]
    fn empty_input_yields_zeroed_stats() {
        let stats = compute_stats(&[]);

        assert_eq!(stats.total_repos, 0);
        assert_eq!(stats.total_stars, 0);
        assert_eq!(stats.total_forks, 0);
        assert_eq!(stats.total_open_issues, 0);
        assert_eq!(stats.total_watchers, 0);
        assert_eq!(stats.original_repos, 0);
        assert_eq!(stats.forked_repos, 0);
        assert_eq!(stats.archived_repos, 0);
        assert!(stats.languages.is_empty());
        assert!(stats.top_repos.is_empty());
    }

    #[test]
    fn groups_languages_skipping_none_and_sorts_by_repos_then_stars() {
        let mut forked = repo("forked", Some("Rust"), 100);
        forked.fork = true;
        let mut archived = repo("archived", Some("Go"), 5);
        archived.archived = true;
        archived.forks_count = 3;
        archived.open_issues_count = 2;
        archived.watchers_count = 7;

        let repos = vec![
            repo("rust-a", Some("Rust"), 10),
            repo("rust-b", Some("Rust"), 20),
            forked,
            repo("go-a", Some("Go"), 50),
            archived,
            repo("no-lang", None, 999),
        ];

        let stats = compute_stats(&repos);

        assert_eq!(stats.total_repos, 6);
        assert_eq!(stats.total_stars, 10 + 20 + 100 + 50 + 5 + 999);
        assert_eq!(stats.total_forks, 3);
        assert_eq!(stats.total_open_issues, 2);
        assert_eq!(stats.total_watchers, 7);
        assert_eq!(stats.original_repos, 5);
        assert_eq!(stats.forked_repos, 1);
        assert_eq!(stats.archived_repos, 1);

        // Rust: 3 repos / 130 stars. Go: 2 repos / 55 stars.
        // The language-less repo (999 stars) must not appear anywhere.
        assert_eq!(stats.languages.len(), 2);
        assert_eq!(stats.languages[0].language, "Rust");
        assert_eq!(stats.languages[0].repos, 3);
        assert_eq!(stats.languages[0].stars, 130);
        assert_eq!(stats.languages[1].language, "Go");
        assert_eq!(stats.languages[1].repos, 2);
        assert_eq!(stats.languages[1].stars, 55);
    }

    #[test]
    fn language_tie_on_repo_count_breaks_by_stars_desc() {
        let repos = vec![
            repo("py-a", Some("Python"), 1),
            repo("py-b", Some("Python"), 2),
            repo("ts-a", Some("TypeScript"), 40),
            repo("ts-b", Some("TypeScript"), 2),
        ];

        let stats = compute_stats(&repos);

        assert_eq!(stats.languages.len(), 2);
        // Both have 2 repos; TypeScript wins on stars (42 vs 3).
        assert_eq!(stats.languages[0].language, "TypeScript");
        assert_eq!(stats.languages[0].stars, 42);
        assert_eq!(stats.languages[1].language, "Python");
        assert_eq!(stats.languages[1].stars, 3);
    }

    #[test]
    fn top_repos_sorted_by_stars_desc_and_capped_at_five() {
        let repos = vec![
            repo("low", Some("Rust"), 1),
            repo("highest", Some("Rust"), 500),
            repo("mid", Some("Rust"), 50),
            repo("second", Some("Rust"), 300),
            repo("fourth", Some("Rust"), 100),
            repo("third", Some("Rust"), 200),
            repo("fifth", Some("Rust"), 10),
        ];

        let stats = compute_stats(&repos);

        let names: Vec<&str> = stats.top_repos.iter().map(|r| r.name.as_str()).collect();
        assert_eq!(
            names,
            vec!["highest", "second", "third", "fourth", "mid"]
        );
        let stars: Vec<u64> = stats
            .top_repos
            .iter()
            .map(|r| r.stargazers_count)
            .collect();
        assert_eq!(stars, vec![500, 300, 200, 100, 50]);
    }

    #[test]
    fn top_repos_with_fewer_than_five_returns_all_sorted() {
        let repos = vec![
            repo("b", None, 2),
            repo("a", None, 9),
            repo("c", None, 2),
        ];

        let stats = compute_stats(&repos);

        let names: Vec<&str> = stats.top_repos.iter().map(|r| r.name.as_str()).collect();
        // Equal stars (b, c) keep input order via the stable sort.
        assert_eq!(names, vec!["a", "b", "c"]);
    }
}
