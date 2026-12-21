use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;
use std::fmt;

/// Application error type shared by all modules.
///
/// Each variant maps to a fixed HTTP status code and a stable machine
/// readable `code` string in the JSON error envelope:
///
/// ```json
/// { "error": { "code": "not_found", "message": "..." } }
/// ```
#[derive(Debug)]
pub enum AppError {
    /// 400 — the caller supplied invalid input (e.g. a bad username).
    InvalidInput(String),
    /// 404 — the requested resource (or route) does not exist.
    NotFound(String),
    /// 429 — the upstream API rate limit was hit.
    RateLimited(String),
    /// 502 — the upstream GitHub API failed or was unreachable.
    Upstream(String),
    /// 500 — an unexpected internal failure.
    Internal(String),
}

impl AppError {
    /// HTTP status code for this error.
    pub fn status_code(&self) -> StatusCode {
        match self {
            AppError::InvalidInput(_) => StatusCode::BAD_REQUEST,
            AppError::NotFound(_) => StatusCode::NOT_FOUND,
            AppError::RateLimited(_) => StatusCode::TOO_MANY_REQUESTS,
            AppError::Upstream(_) => StatusCode::BAD_GATEWAY,
            AppError::Internal(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }

    /// Stable machine-readable error code for the JSON envelope.
    pub fn code(&self) -> &'static str {
        match self {
            AppError::InvalidInput(_) => "invalid_input",
            AppError::NotFound(_) => "not_found",
            AppError::RateLimited(_) => "rate_limited",
            AppError::Upstream(_) => "upstream_error",
            AppError::Internal(_) => "internal_error",
        }
    }

    /// Human-readable error message.
    pub fn message(&self) -> &str {
        match self {
            AppError::InvalidInput(message)
            | AppError::NotFound(message)
            | AppError::RateLimited(message)
            | AppError::Upstream(message)
            | AppError::Internal(message) => message,
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.message())
    }
}

impl std::error::Error for AppError {}

impl From<reqwest::Error> for AppError {
    fn from(err: reqwest::Error) -> Self {
        // Detail goes to the server log only; the client message stays
        // generic so request internals are never echoed back.
        tracing::warn!(error = %err, "GitHub API request failed");
        AppError::Upstream("Tidak bisa menghubungi API GitHub".to_string())
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let status = self.status_code();
        let body = Json(json!({
            "error": {
                "code": self.code(),
                "message": self.message(),
            }
        }));
        (status, body).into_response()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn status_and_code_mapping() {
        let cases = [
            (
                AppError::InvalidInput("bad".into()),
                StatusCode::BAD_REQUEST,
                "invalid_input",
            ),
            (
                AppError::NotFound("gone".into()),
                StatusCode::NOT_FOUND,
                "not_found",
            ),
            (
                AppError::RateLimited("slow down".into()),
                StatusCode::TOO_MANY_REQUESTS,
                "rate_limited",
            ),
            (
                AppError::Upstream("bad gateway".into()),
                StatusCode::BAD_GATEWAY,
                "upstream_error",
            ),
            (
                AppError::Internal("boom".into()),
                StatusCode::INTERNAL_SERVER_ERROR,
                "internal_error",
            ),
        ];

        for (error, status, code) in cases {
            assert_eq!(error.status_code(), status);
            assert_eq!(error.code(), code);
            assert_eq!(error.into_response().status(), status);
        }
    }

    #[test]
    fn display_is_the_message() {
        let error = AppError::NotFound("user not found".into());
        assert_eq!(error.to_string(), "user not found");
    }
}
