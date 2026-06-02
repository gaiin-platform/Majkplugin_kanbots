# Showcase Components

This directory contains **reference implementations** of advanced UI components.
These are excluded from the production build but available for study and adaptation.

## Quick Reference

| Component | Dependencies | Description |
|-----------|-------------|-------------|
| `MapsView.tsx` | leaflet, react-leaflet, @types/leaflet | Interactive maps with markers, routes, location lists |
| `VisualizationsView.tsx` | vega, vega-lite, react-vega, vega-embed | Charts: bar, line, pie, scatter, area, heatmap |
| `CalendarView.tsx` | *(none)* | Calendar with month/week/day views, events |
| `SchedulingView.tsx` | *(none)* | Task scheduling with timeline and list views |
| `ReportsView.tsx` | *(none)* | Document browser with tree navigation |

## How to Use a Showcase Component

### Step 1: Copy the Component
```bash
cp _showcase/MapsView.tsx ../components/
```

### Step 2: Install Dependencies
Check the `@requires` comment at the top of the file, then install:
```bash
# Example for MapsView
npm install leaflet react-leaflet @types/leaflet --legacy-peer-deps

# Example for VisualizationsView
npm install vega vega-lite react-vega vega-embed --legacy-peer-deps
```

### Step 3: Move to Regular Dependencies
Edit `package.json` - move the deps from `optionalDependencies` to `dependencies`:
```json
{
  "dependencies": {
    "leaflet": "^1.9.4",
    "react-leaflet": "^4.2.1",
    "@types/leaflet": "^1.9.21"
  }
}
```

### Step 4: Export from Components
Add to `components/index.ts`:
```typescript
export { MapsView } from './MapsView';
```

### Step 5: Import in App.tsx
```typescript
import { MapsView } from './components';
```

## Component Details

### MapsView
Interactive maps using Leaflet. Features:
- Map markers with popups
- Route polylines
- Location circles
- Map style switching (streets/satellite/terrain)
- Location list sidebar with filtering

### VisualizationsView
Data visualizations using Vega-Lite. Features:
- Bar, line, pie, scatter, area charts
- Heatmaps
- Tabbed views
- Time range selector
- Export and refresh actions

### CalendarView
Full calendar implementation. Features:
- Month, week, day views
- Color-coded events by type
- Date selection
- Event details panel
- Event creation popover

### SchedulingView
Task scheduling UI. Features:
- Timeline and list view modes
- Task progress bars
- Assignee avatars
- Priority indicators
- Status filtering

### ReportsView
Document browser. Features:
- Tree-based navigation
- Expand/collapse folders
- Status indicators
- View mode selector
- Action toolbar

## Why Are These Separate?

1. **Build size**: Maps and charts add significant bundle size
2. **Dependencies**: Leaflet and Vega require extra npm packages
3. **Optional features**: Not every plugin needs maps or charts
4. **Clean builds**: Template builds out-of-the-box without optional deps

## See Also

- `App.showcase.tsx` - Full app using all showcase components
- `components/` - Core components (no extra deps required)
- `CLAUDE.md` - Development instructions
