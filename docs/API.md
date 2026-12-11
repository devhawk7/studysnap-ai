# HTTP API

All generation responses use JSON and no-store caching. GET /api/health returns {"status":"ok"} and checks process availability only.

## Generate

POST /api/study/generate with Content-Type application/json. Send the following structure with at least 100 characters and 16 words of actual educational content.

```json
{
  "segments": [
    {
      "ref": "Paragraph 1",
      "text": "A training set fits model parameters. A validation set selects hyperparameters. A held-out test set measures performance after model selection."
    }
  ],
  "preferences": {
    "difficulty": "Medium",
    "length": "Standard",
    "cards": 5,
    "questions": 5,
    "language": "Auto-detect"
  },
  "section": "all"
}
```

References use Page N or Paragraph N. IDs must be unique across passages. Counts are 5, 10, 15 or 20. Difficulty supports Easy, Medium, Hard and Mixed. Summary length supports Short, Standard and Detailed. Language supports Auto-detect, English, Uzbek and Russian. A minimal source can pass the length check and still be academically insufficient for five distinct questions.

## Regenerate

POST /api/study/regenerate with the same source and preferences, and section set to summary, flashcards or quiz. The response contains only that section and status metadata. The client resets progress affected by a replaced quiz or deck.

## Responses

Success is {"data":{...}}. Errors use {"error":"readable message"}. Status codes include 400 for malformed input, 403 for a conflicting browser origin, 413 for size or token limits, 415 for media type, 422 for insufficient material, 429 for throttling, 499 for cancellation, 502 for a refused, malformed or unavailable provider response, 503 for missing service configuration, and 504 for timeouts. Clients can cancel fetch or explicitly retry. The server does not return raw provider errors or uploaded text in errors.
