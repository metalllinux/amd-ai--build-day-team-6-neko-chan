# Sales Evidence Agent

Run from the repository root with `uv run sales_agent/app.py`, then open
http://127.0.0.1:8765/. The ledger state lives in the open tab.

The included fixtures start with ten seed deals. Click **Load baseline
S001–S030**, then **Import S031**. D04 should advance from evidence stage 3 to
stage 4 and show the December 10 commitment and its original quote. The
evidence-weighted pipeline should move from ¥11,200,000 to ¥11,800,000.
The files are in `sales_agent/demo` for testing the manual import path.

**Import files** accepts a Seed Deals workbook and activity files in the
bundled CSV/TXT formats. **Activity log** exposes exact input text and lets a
reviewer confirm an ambiguous deal match. **Export Excel** downloads the
deal ledger, commitments, and activities as three worksheets.

The default local rules are designed for the supplied English fixtures.
For model-backed extraction, set `SALES_AGENT_MODEL_URL` to an
OpenAI-compatible endpoint base including its version path, set
`SALES_AGENT_MODEL` to its model ID and, if required, set
`SALES_AGENT_MODEL_KEY` in the server environment. Then enable **Use
configured model** in the UI. Matching and ledger updates still run locally.
With this option enabled, matched activity text is sent to the configured
provider for extraction. Use only material approved for that provider.
