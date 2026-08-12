# Azure symbols

Prefer built-in vector stencil references under `mxgraph.azure.*` when a verified matching shape exists. Common semantic targets include virtual machines, functions, app services, storage, databases, identity, messaging, monitoring, and virtual networks.

Some newer Azure library entries use relative SVG assets that may not render in every MCP preview. Do not guess or embed those paths. Fall back to a generic semantic shape labeled with the official service name when the vector stencil cannot be verified.
