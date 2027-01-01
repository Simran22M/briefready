# BriefReady API Contract

## Endpoint

POST /api/review

## Request

Content-Type: application/json

{
  "request": "Build a modern website quickly."
}

## Response

{
  "items": [
    {
      "id": "i1",
      "type": "deliverable",
      "text": "Home page",
      "status": "Confirmed",
      "quote": "Create a home page."
    }
  ],
  "questions": [
    {
      "question": "What content should the home page include?",
      "risk": "Missing content may delay development.",
      "priority": 1
    }
  ]
}

## Item types

- deliverable
- feature
- constraint
- date
- responsibility
- vague

## Status values

- Confirmed
- Unclear
- Missing

## Quote verification

- Confirmed items must have exact supporting quotes.
- Matching ignores case and extra whitespace.
- Unverified Confirmed items become Unclear.
- Missing items have empty quotes.

## Validation

- Request must be a non-empty string.
- Maximum request length: 5000 characters.
- Only POST requests are accepted.

## Error responses

Errors use:

{
  "error": "Readable error message"
}

HTTP statuses:

- 400: Invalid request
- 405: Method not allowed
- 413: Request too long
- 429: Rate limit exceeded
- 500: Internal server error
- 502: AI service error
- 504: AI service timeout

## Future reply support

The optional fields `previous` and `reply` are reserved
for future conversation-based clarification support.
Their schemas must be agreed before implementation.