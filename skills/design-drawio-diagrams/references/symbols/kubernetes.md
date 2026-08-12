# Kubernetes symbols

Use these verified built-in Draw.io stencil identifiers for common Kubernetes resources:

| Resource | Cell style fragment |
|---|---|
| Node | `shape=mxgraph.kubernetes.node` |
| Pod | `shape=mxgraph.kubernetes.pod` |
| Deployment | `shape=mxgraph.kubernetes.deploy` |
| Service | `shape=mxgraph.kubernetes.svc` |
| Ingress | `shape=mxgraph.kubernetes.ing` |
| Namespace | `shape=mxgraph.kubernetes.ns` |
| ConfigMap | `shape=mxgraph.kubernetes.cm` |
| Secret | `shape=mxgraph.kubernetes.secret` |
| PersistentVolume | `shape=mxgraph.kubernetes.pv` |
| PersistentVolumeClaim | `shape=mxgraph.kubernetes.pvc` |

Use nested containers to communicate cluster, namespace, and workload scope. Keep the full Kubernetes resource name as the visible label. If a requested resource is absent or its stencil does not render, use a generic semantic node with the resource name. Do not bundle third-party icon assets.

Verification source: Draw.io's built-in `kubernetes.xml` stencil set. The abbreviated identifiers above are the shape names registered by Draw.io.
