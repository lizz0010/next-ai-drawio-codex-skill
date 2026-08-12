# Kubernetes symbols

Prefer verified built-in stencils under `mxgraph.kubernetes.*` for common Kubernetes resources such as cluster, namespace, node, pod, deployment, service, ingress, config, secret, and persistent storage.

Use nested containers to communicate scope: cluster, namespace, workload, then resource. If a requested resource lacks a verified stencil, use a generic semantic shape with the standard resource name. Do not bundle third-party icon files.
