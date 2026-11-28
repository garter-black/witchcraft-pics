/** The backend answered with something that is NOT the studio's JSON contract:
    an HTML routing page, an empty body, or an edge interstitial.

    This is deliberately a DISTINCT type from a credential problem. The studio is
    served as a single-page app, so an unhandled path or an expired sign-in
    answers with an HTML document rather than an API error; a client that calls
    `response.json()` on it raises a bare SyntaxError, and a UI that then reports
    "the studio renderer is owner-restricted" has invented a permissions problem
    and hidden the real subject (a redirect or a missing route). Carrying the
    status and the redirect target lets the caller say what actually happened.

    Never widen this into a generic Error: the whole point is that a routing fault
    and a credential fault are told apart by TYPE, not by matching prose. */
export class BackendShapeError extends Error {
  /** The HTTP status the backend actually returned. */
  readonly status: number;
  /** Where the response ended up, when the fetch was redirected. */
  readonly redirectedTo: string | null;

  constructor(message: string, status: number, redirectedTo: string | null = null) {
    super(message);
    this.name = "BackendShapeError";
    this.status = status;
    this.redirectedTo = redirectedTo;
  }
}
