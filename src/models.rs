//! Data models shared across the GitHub client, stats computation, cache,
//! and HTTP routes.
//!
//! Field names intentionally mirror the GitHub REST API so responses can be
//! deserialized directly and re-serialized to the dashboard frontend without
//! a mapping layer. Fields the API may omit (or return as `null`) are
//! `Option<T>` and/or carry `#[serde(default)]`.

use serde::{Deserialize, Serialize};

/// A GitHub user profile (`GET /users/{username}`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Profile {
    pub login: String,
    #[serde(default)]
    pub name: Option<String>,
    pub avatar_url: String,
    pub html_url: String,
    #[serde(default)]
    pub bio: Option<String>,
    #[serde(default)]
    pub company: Option<String>,
    #[serde(default)]
    pub location: Option<String>,
    #[serde(default)]
    pub blog: Option<String>,
    pub public_repos: u64,
    #[serde(default)]
    pub public_gists: u64,
    pub followers: u64,
    pub following: u64,
    pub created_at: String,
}

/// A GitHub repository (`GET /users/{username}/repos`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Repo {
    pub id: u64,
    pub name: String,
    pub full_name: String,
    pub html_url: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub language: Option<String>,
    #[serde(default)]
    pub stargazers_count: u64,
    #[serde(default)]
    pub forks_count: u64,
    #[serde(default)]
    pub open_issues_count: u64,
    #[serde(default)]
    pub watchers_count: u64,
    #[serde(default)]
    pub size: u64,
    #[serde(default)]
    pub private: bool,
    #[serde(default)]
    pub fork: bool,
    #[serde(default)]
    pub archived: bool,
    #[serde(default)]
    pub default_branch: String,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default)]
    pub pushed_at: Option<String>,
    #[serde(default)]
    pub topics: Vec<String>,
}

/// The repository reference embedded in an activity event.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActivityRepo {
    pub id: u64,
    pub name: String,
    pub url: String,
}

/// A public activity event (`GET /users/{username}/events/public`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Activity {
    pub id: String,
    #[serde(rename = "type")]
    pub event_type: String,
    pub created_at: String,
    pub repo: ActivityRepo,
    #[serde(default)]
    pub payload: Option<serde_json::Value>,
}

/// Aggregated repository/star counts for one programming language.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LanguageStat {
    pub language: String,
    pub repos: u64,
    pub stars: u64,
}

/// Aggregate statistics computed from a user's repositories.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Stats {
    pub total_repos: u64,
    pub total_stars: u64,
    pub total_forks: u64,
    pub total_open_issues: u64,
    pub total_watchers: u64,
    pub original_repos: u64,
    pub forked_repos: u64,
    pub archived_repos: u64,
    pub languages: Vec<LanguageStat>,
    pub top_repos: Vec<Repo>,
}

/// The full dashboard payload returned by `GET /api/dashboard`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Dashboard {
    pub profile: Profile,
    pub stats: Stats,
    pub repos: Vec<Repo>,
    pub activity: Vec<Activity>,
    pub generated_at: String,
}

/// Service health payload returned by `GET /api/health`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Health {
    pub status: String,
    pub service: String,
    pub version: String,
}
