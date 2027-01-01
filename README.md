# Robot data for AI assistants

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-global-robot-index-robot-data-mcp-69753862/badge.svg)](https://www.tensorblock.co/mcp/servers/github-global-robot-index-robot-data-mcp-69753862)

An MCP server that lets Claude, Cursor and other assistants answer questions about robots with numbers you can check. It runs on your computer, needs no account or key, and makes no network calls.

Ask things like:

- What payload does a typical collaborative robot carry, and how many models is that based on?
- How many humanoid robots have a public shop price?
- Which cities have the most robot makers?

Every answer includes the sample size, the limits of the figure and a source you can cite.

## Install

**Claude Desktop:** download `robot-data-mcp.mcpb` from the [latest release](https://github.com/global-robot-index/robot-data-mcp/releases/latest) and open it.

**Other clients** (Node.js 18 or newer):

```json
{
  "mcpServers": {
    "robot-data": {
      "command": "npx",
      "args": ["-y", "github:global-robot-index/robot-data-mcp"]
    }
  }
}
```

## Tools

| Tool | What it returns |
| --- | --- |
| `list_robot_categories` | 18 robot and component categories, with models and makers in each |
| `get_typical_specifications` | Minimum, quartiles, median and maximum of payload, reach, runtime and other figures |
| `get_shop_prices` | Median, lowest and highest shop price, and how many models have a price |
| `get_makers_by_place` | Makers and models by country or city |

All tools are read-only.

## What the data can and cannot tell you

The data is a fixed snapshot from 29 December 2026: 3,220 models from 471 makers. It contains totals and ranges only. There are no specifications of individual robots.

- Counts describe one catalogue. They are not sales or market share.
- Specifications are as published by makers, not measured.
- A missing price means none was recorded, not that the maker refuses to publish one.
- Chinese makers are covered in more depth than others.

For a single robot or a newer figure, use the [robot directory](https://globalrobotindex.com/en/robots?utm_source=github&utm_medium=referral&utm_campaign=robot_data_jan27&utm_content=mcp_readme) or the [current statistics](https://globalrobotindex.com/en/statistics?utm_source=github&utm_medium=referral&utm_campaign=robot_data_jan27&utm_content=mcp_readme).

## Licence and source

Code: MIT. Data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit "Global Robot Index, Robot Statistics, edition 2026-12, [doi:10.5281/zenodo.25751693](https://doi.org/10.5281/zenodo.25751693)".

Published by Global Robot Index, a SalesMind Pte. Ltd. project. SalesMind works with some robot makers and may earn introduction fees. This does not affect rankings.
