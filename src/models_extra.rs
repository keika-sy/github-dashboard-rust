//! Additional data models for the v0.2 dashboard features: contribution
//! heatmap, user search, and repository detail.
//!
//! Like `models.rs`, field names mirror the GitHub REST API where the payload
//! comes straight from it, so responses deserialize directly and re-serialize
//! to the frontend without a mapping layer. Fields the API may omit (or
//! return as `null`) are `Option<T>` and/or carry `#[serde(default)]`.

use serde::{Deserialize, Serialize};

/// One day in a user's contribution calendar.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContributionDay {
    pub date: String,
    pub count: u64,
    pub level: u8,
}

/// A user's contribution calendar (`GET /api/contributions`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Contributions {
    pub user: String,
    pub total: u64,
    pub days: Vec<ContributionDay>,
}

/// One result item from GitHub user search (`GET /search/users`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserSearchItem {
    pub login: String,
    pub avatar_url: String,
    pub html_url: String,
    #[serde(default)]
    pub score: f64,
}

/// GitHub user search payload (`GET /api/search/users`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserSearch {
    pub total_count: u64,
    #[serde(default)]
    pub items: Vec<UserSearchItem>,
}

/// One language's share of a repository's code, by bytes.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoLanguage {
    pub language: String,
    pub bytes: u64,
    pub percent: f64,
}

/// A repository contributor (`GET /repos/{owner}/{name}/contributors`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Contributor {
    pub login: String,
    pub avatar_url: String,
    pub html_url: String,
    #[serde(default)]
    pub contributions: u64,
}

/// A repository release (`GET /repos/{owner}/{name}/releases`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReleaseInfo {
    pub tag_name: String,
    #[serde(default)]
    pub name: Option<String>,
    pub html_url: String,
    #[serde(default)]
    pub published_at: Option<String>,
}

/// A recent commit, flattened from the GitHub commits payload.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommitInfo {
    pub sha: String,
    pub message: String,
    pub html_url: String,
    pub author_name: String,
    pub date: String,
}

/// The repository detail payload returned by `GET /api/repo`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoDetail {
    pub repo: crate::models::Repo,
    pub languages: Vec<RepoLanguage>,
    pub contributors: Vec<Contributor>,
    pub latest_release: Option<ReleaseInfo>,
    pub recent_commits: Vec<CommitInfo>,
}
