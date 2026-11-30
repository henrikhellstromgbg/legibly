# Colour-vision simulation attribution

Legibly ports the Brettel1997 linear-sRGB matrices and separation-plane method from Nicolas Burrus's public-domain libDaltonLens implementation, checked2026-11-29:

- Source: https://github.com/DaltonLens/libDaltonLens/blob/master/libDaltonLens.c
- Licence: https://github.com/DaltonLens/libDaltonLens/blob/master/LICENSE (Unlicense, included alongside this file).
- Method explanation: https://daltonlens.org/understanding-cvd-simulation/

The matrices model protanopia, deuteranopia and tritanopia at full severity; intermediate severity is a linear interpolation, not a medical model or diagnosis. Simulations do not reproduce an individual's perception. Legibly does not use the commercially restricted HCIRN code. The TypeScript port keeps alpha unchanged and decodes/encodes sRGB explicitly.
