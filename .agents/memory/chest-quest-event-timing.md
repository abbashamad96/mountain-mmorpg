---
name: Chest quest event timing
description: The authoritative timing rule for chest-collection quest progress.
---

Chest collection progress is an opening event, not an inventory event. Report it exactly once when the chest is opened, before the revealed reward can be equipped, bagged, salvaged, sold, listed, consumed, or otherwise handled.

**Why:** The same revealed item can take several mutually exclusive paths, and counting from an action handler either misses paths or risks counting a single opening more than once.

**How to apply:** Keep the event at the chest-opening boundary and do not repeat it from reward disposition buttons.