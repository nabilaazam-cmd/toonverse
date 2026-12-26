// The limits of the free and premium plans (D6 in docs/decisions.md), with the names docs/api.md uses.
//
// Everyone gets the free limits for now. Task 11.6 replaces them with the user's real limits. These
// numbers only guide the UI: the server will enforce the layer limit when a scene is saved (Task 11.4).

export const FREE_LIMITS = Object.freeze({ maxLayers: 10 });
export const PREMIUM_LIMITS = Object.freeze({ maxLayers: 20 });
