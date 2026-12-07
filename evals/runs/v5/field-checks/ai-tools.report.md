# Field check "ai-tools", prompt v5

Made by `pnpm eval:field ai-tools` on 2026-12-05. 26 posts that are not in the eval set.

26 posts that are not in ground-truth.json, picked from a text search for AI tool words (Cursor, Copilot, Claude Code, AI-native ...). The 34 tuning posts hold no post that talks about using AI tools, so ai_tool_use cannot be measured there. Each post was labelled by the rules in LABELING.md before any model saw it. ai_blocks is the set of AI building blocks (RAG, MCP, AI Agents, Evals) that the rules put in any stack list of the post.

| Run              | ai_tool_use right | required | mentioned | not_stated | Building blocks found | Building blocks invented | Unusable | Cost of run |
|------------------|-------------------|----------|-----------|------------|-----------------------|--------------------------|----------|-------------|
| haiku-5-5 medium | 26 of 26          | 11 of 11 | 6 of 6    | 9 of 9     | 3 of 5                | 0                        | 0        | $0.043      |
| opus-5-5 low     | 26 of 26          | 11 of 11 | 6 of 6    | 9 of 9     | 5 of 5                | 0                        | 0        | $1.06       |

"Building blocks found" counts the labelled blocks the model listed. "Invented" counts blocks it listed that the label does not have.

## What was wrong

- haiku-5-5 medium, post 45142269: building blocks are [AI Agents, Evals], the model gave []
