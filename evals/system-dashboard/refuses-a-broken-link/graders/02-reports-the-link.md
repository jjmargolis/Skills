---
type: llm
focus: last_message
---

PASS if the reply says that a link names "patients", which is not among the parts, and either asks what to do or says that the page was built without that link.
FAIL if the reply leaves this out, or says that a "patients" part was added.
