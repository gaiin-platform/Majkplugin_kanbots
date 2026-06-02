ALWAYS WRITE A DESIGN FOR A PLUGIN to a design/design.md file or a somefeature.md before starting. The
design should explain where it will integrate or modify the existing code and be cohesive in style
and pattern. You must keep updating this file with "Note: WORKING ON THIS" as you go updates...this way
you can always know where you were if you have to stop and come back. 

0. When you first start building a plugin, update the org / etc. in package.json if it is still the original sample, then npm install
1. Always build in reasonable size pieces
2. When you add logic, write tests and run them. 
3. All tests must pass...you want provably working code.
4. If you are going to end up with a huge file, try to modularize it and use imports to compose from the aggreagete parts. Put the parts in a folder to keep them together.
5. Build, test, build, test...continue until it all works. 
6. Start with business logic. Make sure that is correct using mocks.
7. Then, if real test accounts / data / credentials / etc. are available, test the back-end functions with what you are given. If not, move on.
8. Write the UI contract (See testing in start here). We want to think through the use cases and create a contract that allows us to build tests and UIs that are all neatly tied together. The UI can evolve while still fulfilling the contract and not breaking it.
9. Build the UI in reusable components...not too many...just the right number where it makes sense and there is good commonality. Either way, split up components to avoid giant files.
10. Run UI tests and make sure they pass and check carefully...also look at the screenshots to verify the look is right and what you see makes sense.

## UI Development

### Directory Structure
```
ui/src/
├── App.tsx              # Your plugin entry point (minimal starter)
├── App.showcase.tsx     # Full reference app (study this!)
├── components/          # Core components (no extra deps)
├── _showcase/           # Advanced components (require extra deps)
└── generated/           # Auto-generated hooks
```

### Core Components (in `components/`)
These work out of the box - no additional dependencies:
- `PageLayout` - Full-page layout with collapsible sidebar
- `ContentPane` - Standardized content wrapper
- `SectionCard` - Card with header, icon, actions
- `DataTable` - Sortable, filterable tables
- `Timeline` - Event timeline
- `TreeView` - Hierarchical navigation
- `PropertiesPanel` - Detail panel
- `AIChat` - Chat interface

### Showcase Components (in `_showcase/`)
These require additional dependencies - copy to `components/` to use:
- `MapsView` - Requires: `npm install leaflet react-leaflet @types/leaflet`
- `VisualizationsView` - Requires: `npm install vega vega-lite react-vega vega-embed`
- `CalendarView` - No extra deps (can copy directly)
- `SchedulingView` - No extra deps (can copy directly)
- `ReportsView` - No extra deps (can copy directly)

See `_showcase/README.md` for detailed usage instructions.

### Import Patterns

From `App.tsx`:
```typescript
import { useGetSampleItems } from './generated/hooks';
import { PageLayout, DataTable } from './components';
```

From `components/MyComponent.tsx`:
```typescript
import { useGetSampleItems } from '../generated/hooks';
import { Card, Button } from '@heroui/react';
```

### Workflow
1. Study `App.showcase.tsx` to understand the full pattern
2. Browse `components/` for core building blocks
3. If you need maps/charts, copy from `_showcase/` and install deps
4. Create your own components in `components/`
5. Wire them up in `App.tsx`
6. Test with `npm run dev`

### Using a Showcase Component
```bash
# 1. Copy the component
cp ui/src/_showcase/MapsView.tsx ui/src/components/

# 2. Install dependencies (check @requires in file header)
npm install leaflet react-leaflet @types/leaflet --legacy-peer-deps

# 3. Move deps from optionalDependencies to dependencies in package.json

# 4. Export from components/index.ts
echo "export { MapsView } from './MapsView';" >> ui/src/components/index.ts

# 5. Import in App.tsx
``` 
