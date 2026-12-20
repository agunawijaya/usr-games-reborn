# 0002 — Sculpted creatures: distance shapes, surface nets and automatic skinning

- **Status:** Proposed (hero-frame checkpoint, 2026-12-08)
- **Date:** 2026-12-08

## Context

The prompt asks for 56+ monsters, two pets and six heroes that are "the strongest part of the
game": clear silhouettes, readable faces, real materials and secondary motion, all drawn in code.
A first pass built from spheres, cylinders and lathes looked like a box of toys: hard seams at every
joint, tube limbs, no flesh between parts.

## Decision

Bodies are described, not modelled:

1. A species file lists **bones** (with bind positions) and **parts**: round cones, flat-ended
   frustums, ellipsoids and rounded boxes, each on a bone, with a colour and a blend radius. Paint
   parts add markings without volume; carve parts cut; bare parts mark skin that grows no fur.
2. **Surface nets** (`src/render/sculpt/surface-nets.ts`) mesh the smooth union of the parts once
   per species, with normals from the field's gradient.
3. Each vertex is **skinned** to the bones of the parts it is nearest, with soft weights, so joints
   bend with flesh either side; markings come from **vertex colours**.
4. **Shell fur** (`src/render/creatures/fur.ts`) samples strands by position, so it needs no UVs,
   follows the skeleton, and stops at bare skin.
5. Eyes, noses, teeth, collars, whiskers and tails that must stay crisp or bare are rigid parts on
   the bones. The hero's face, hair and hats are rigid on the head bone; clothes are colour and
   volume in the sculpt (robes, tunics), with the kit (packs, weapons, lanterns) rigid on top.

```mermaid
flowchart LR
  spec[Species: bones + parts] --> field[Smooth-union distance field]
  field --> nets[Surface nets mesh]
  nets --> skin[Skin weights + vertex colours + fur mask]
  skin --> mesh[SkinnedMesh]
  mesh --> fur[Fur shells on the same skeleton]
  rigid[Eyes, teeth, collars, hats] --> mesh
```

## Consequences

- A new monster is a description of bones and shapes, typically 60–120 lines, animated through the
  shared pose helpers. Phase B builds the rest of the bestiary this way.
- Meshing runs once per species at load and is cached; its cost is not measured yet. Phase B
  measures it and moves it into a worker, or precomputes it at build time, if load time suffers.
- Fur shells are the main per-pixel cost on High; Medium and Low draw fewer shells.
