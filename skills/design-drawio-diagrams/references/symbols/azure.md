# Azure symbols

Use these verified built-in Draw.io stencil identifiers when the matching Azure service is requested:

| Service | Cell style fragment |
|---|---|
| Azure Virtual Machines | `shape=mxgraph.azure.virtual_machine` |
| Azure Virtual Network | `shape=mxgraph.azure.virtual_network` |
| Azure SQL Database | `shape=mxgraph.azure.sql_database` |
| Azure Blob Storage | `shape=mxgraph.azure.storage_blob` |
| Azure Queue Storage | `shape=mxgraph.azure.storage_queue` |
| Azure Service Bus | `shape=mxgraph.azure.service_bus` |
| Microsoft Entra ID / Azure Active Directory | `shape=mxgraph.azure.azure_active_directory` |

Keep the official service name as the visible label. Some newer Azure entries rely on SVG assets that may not render in every MCP preview; when a listed stencil fails or a service is unknown, use a generic semantic node with the service label. Do not guess or embed a remote image path.

Verification source: Draw.io's built-in `azure.xml` stencil set. Draw.io registers the set name and lower-cased shape name, replacing spaces with underscores.
