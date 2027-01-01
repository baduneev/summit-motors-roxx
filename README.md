# Summit Motors Nepal

An independent Mahindra SUV dealership preview built in Next.js, TypeScript, React, Three.js, GSAP ScrollTrigger, Lenis and Zustand. Summit Motors is an example identity. Nothing in this preview establishes manufacturer endorsement, Nepal stock, a binding price or a confirmed appointment.

## Run locally

Use Node.js 22 or 24 LTS and npm. This workspace was also built with Node 26. The release includes both compressed models and the WebP illustrations. No Blender, cloud account or external API key is needed for the preview.

```sh
npm ci
npm run dev
```

Open [the site](http://localhost:3000). On a clean checkout, copy [.env.example](.env.example) to .env.local and configure a unique ADMIN_PASSWORD to enable [the desk](http://localhost:3000/admin). The original local workspace already has a randomly generated password in the ignored file. The default username is admin. Use synthetic customer data only. Development and production previews must not share an embedded database concurrently.

## Experience

- Scroll in either direction or use the bottom centre control. On the opening screen the arrows browse the inventory. Later they step between chapters. The first vehicle has a live 3D model. The other five are image previews. Use the sliders icon for graphics quality.
- [Configurator](http://localhost:3000/configure) supports pointer, keyboard and touch. Try camera presets, two alloy designs, lights, doors, paint, location and accessories. Share copies a link. Pricing changes by trim and accessories. Trims share the same illustrative body and cockpit. Accessories are quotation items and have no dedicated meshes.
- [Models](http://localhost:3000/models) supports filtering and comparison. The detail pages include project-generated PDF guides. [Finance](http://localhost:3000/finance) calculates fixed monthly payments, using a separate zero-rate branch.
- Booking, callback, quotation and general enquiry requests are saved for manual follow-up. They do not trigger outgoing messages. Staff use the authenticated desk to review requests, change status, manage the inventory, upload images and export CSV.

## Launch checklist

1. Follow [BACKEND.md](BACKEND.md) for PostgreSQL, credentials, migrations, image storage, backups, origin checks and environment settings. Run on a Node host with a persistent database. A static export cannot serve this application.
2. Set the real dealer identity, showroom names, phone, WhatsApp number with country code, address and hours before building. Missing contact channels stay hidden. Confirm rights, customer privacy terms, pricing, vehicle details and stock. Replace the preview disclaimers and sample catalogue only after approval. No real dealer credentials, contact information or public domain were supplied.
3. Configure HTTPS and a managed PostgreSQL database. Run `npm ci`, `npm run build` and `npm start`. Keep public/, migrations/ and the Next build together. Use a fresh database for deployment. Never distribute .env.local, .data/, .next/ or tmp/.
4. Review [asset rights and specifications](ASSET_LICENSES.md), [model regeneration](MODEL_LICENSE.md), [rendering notes](SCENE_LICENSE.md), [QA results](TESTING.md) and [screenshots](output/playwright).

## Implementation map

The catch-all page loads published inventory on the server. Site.tsx houses navigation, lead forms and finance. Experience.tsx sends continuous scroll progress to the on-demand renderer in components/scene. Configurator.tsx mounts the same renderer for orbit controls. Showroom.tsx drives filtering, galleries and comparison. The admin UI and HTTP handlers live under app/admin and app/api. The single SQL migration is in migrations/.


## Integrated graphics and studio lighting

For an 8 GB laptop, use Balanced. The quality picker on the home page is next to the sound switch. The configurator has its own selector. Balanced loads the 683 KB mesh with baked ambient occlusion. During desktop scroll it caps the canvas at 1.06 million pixels, omits the second vehicle pass used for floor reflections and restores the resting image after interaction. Type and controls stay at browser resolution. Performance lowers the motion cap to 520,000 pixels and omits mirror rendering entirely. High loads the 1.29 MB asset and keeps the floor pass during camera movement.

The vehicle uses separate clearcoat and flake-colour responses, a procedural HDR studio, a body-space lighting profile, angle-dependent tinted glass, projector geometry and shader-based tyre grain. These effects approximate a studio photograph within a real-time budget. Glass reflections and outdoor reflections use an analytic lighting model. The display model remains an original artistic interpretation.

To capture timings and screenshots on a running local instance, use Node 22 or newer, install Playwright Chromium and run the following commands.

```sh
node scripts/profile.mjs local
node scripts/compare-render.mjs local
node scripts/orbit-check.mjs
node scripts/lighting-check.mjs
```

The profiler uses hardware-accelerated Chromium at 1366 × 768. Set WIDTH and HEIGHT to test another viewport. It sets browser hints to 8 GB and 12 logical cores without constraining physical RAM. It records WebGL submissions during three complete passes in output/playwright. Compare the five views at the default viewport against the original screenshots. The remaining scripts check the front doors, wheel sets, camera controls, hotspots, quality switching, paint, lights and environment. See TESTING.md for results.

