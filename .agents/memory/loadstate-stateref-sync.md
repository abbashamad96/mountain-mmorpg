---
name: loadState stateRef sync
description: loadState and resetGameState must sync stateRef.current or functions reading it immediately after load get stale state.
---

## Rule
`loadState` must assign `stateRef.current = newState` before calling `setGameState(newState)`. `resetGameState` must also do `stateRef.current = defaultGameState`.

## Why
`startCraftingJob` and any function that reads `stateRef.current` directly (rather than via React state closure) will see the old/default state if `loadState` only calls `setGameState`. This caused the crafting bug where all materials appeared missing immediately after loading from AsyncStorage.

## How to apply
Any new function added to GameContext that uses `stateRef.current` will silently fail if called immediately after login/load. Always keep stateRef in sync whenever game state is replaced wholesale.
