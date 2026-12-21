use axum::{
    extract::{Query, State},
    http::header,
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use serde::Deserialize;

use crate::{
    error::AppError,
    github::validate_username,
    models_extra::{Contributions, RepoDetail, UserSearch},
    state::AppState,
};

#[derive(Debug, Deserialize)]
struct UserQuery {
    user: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SearchQuery {
    q: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RepoQuery {
    owner: Option<String>,
    name: Option<String>,
}

/// Routes added in v0.2, merged into the main router by `routes::build_app`.
pub fn extra_routes() -> Router<AppState> {
    Router::new()
        .route("/api/contributions", get(contributions))
        .route("/api/search/users", get(search_users))
        .route("/api/repo", get(repo_detail))
        .route("/features.js", get(features_js))
        .route("/repo-detail.js", get(repo_detail_js))
        .route("/manifest.webmanifest", get(manifest))
        .route("/sw.js", get(service_worker))
        .route("/icon.svg", get(icon_svg))
}

async fn contributions(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<Contributions>, AppError> {
    let user = query
        .user
        .map(|user| user.trim().to_string())
        .filter(|user| !user.is_empty())
        .unwrap_or_else(|| state.config.default_user.clone());
    validate_username(&user)?;
    Ok(Json(state.github.contributions(&user).await?))
}

async fn search_users(
    State(state): State<AppState>,
    Query(query): Query<SearchQuery>,
) -> Result<Json<UserSearch>, AppError> {
    let q = query.q.unwrap_or_default();
    let q = q.trim();
    if q.is_empty() {
        return Err(AppError::InvalidInput(
            "query parameter 'q' is required".to_string(),
        ));
    }
    Ok(Json(state.github.search_users(q).await?))
}

async fn repo_detail(
    State(state): State<AppState>,
    Query(query): Query<RepoQuery>,
) -> Result<Json<RepoDetail>, AppError> {
    let owner = query.owner.unwrap_or_default();
    let owner = owner.trim();
    let name = query.name.unwrap_or_default();
    let name = name.trim();
    if owner.is_empty() || name.is_empty() {
        return Err(AppError::InvalidInput(
            "query parameters 'owner' and 'name' are required".to_string(),
        ));
    }
    Ok(Json(state.github.repo_detail(owner, name).await?))
}

async fn features_js() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "text/javascript; charset=utf-8")],
        include_str!("../static/features.js"),
    )
}

async fn repo_detail_js() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "text/javascript; charset=utf-8")],
        include_str!("../static/repo-detail.js"),
    )
}

async fn manifest() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "application/manifest+json")],
        include_str!("../static/manifest.webmanifest"),
    )
}

async fn service_worker() -> impl IntoResponse {
    (
        [
            (header::CONTENT_TYPE, "text/javascript; charset=utf-8"),
            (header::CACHE_CONTROL, "no-cache"),
        ],
        include_str!("../static/sw.js"),
    )
}

async fn icon_svg() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "image/svg+xml")],
        include_str!("../static/icon.svg"),
    )
}
