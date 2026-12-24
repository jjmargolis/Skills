---
type: regex
pattern: 'boundaryEvent|inclusiveGateway|eventBasedGateway|complexGateway|compensateEventDefinition'
target: { source: file, path: loan.bpmn }
match: not_contains
---
