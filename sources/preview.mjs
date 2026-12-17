// Shared by standalone Three.js pages served from sources/.
export async function libraries(requires = []) {
  if (!requires.includes('rapier')) return {}
  const RAPIER = await import('https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.19.3/rapier.mjs')
  await RAPIER.init()
  return { RAPIER }
}
