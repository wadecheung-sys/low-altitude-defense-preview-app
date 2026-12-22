import type { AreaPaintItem } from './areaShapeGeometry'
import type { AreaShape } from '@/api/lad/area/types'
import { GIS_BASE_LAT, GIS_BASE_LNG } from './areaGisConstants'
import {
  parseFillStyle,
  percentRadiusToMeters,
  percentToLatLng,
  shapeToLatLngRing
} from './areaGisCoords'
import { getShapeHandles } from './areaGisShapeEdit'
import basemapUrl from '@/assets/area-basemap.jpg'
import L from 'leaflet'

/** 地图叠放：先绘低裁剪优先级，后绘高优先级（高优先级图形压住低优先级） */
export function sortPaintItemsForMapStack(items: AreaPaintItem[]): AreaPaintItem[] {
  return [...items].sort((a, b) => a.renderOrder - b.renderOrder)
}

function holeRings(holes: AreaShape[]): [number, number][][] {
  return holes.map((h) => shapeToLatLngRing(h)).filter((r) => r.length >= 3)
}

function fillFromItem(item: AreaPaintItem) {
  return parseFillStyle(item.shape.color || item.fillColor)
}

export function renderPaintItemsOnMap(
  map: L.Map,
  group: L.LayerGroup,
  items: AreaPaintItem[],
  options: { fitBounds?: boolean } = {}
) {
  group.clearLayers()
  const sorted = sortPaintItemsForMapStack(items)
  const bounds: L.LatLngBounds[] = []

  sorted.forEach((item) => {
    const { color, fillOpacity } = fillFromItem(item)
    // 当前编辑区域强调显示，其他区域作为对照层弱化为虚线浅填充，避免遮挡绘制操作。
    const isHighlight = !!item.highlight
    const style: L.PathOptions = {
      color,
      fillColor: color,
      fillOpacity: isHighlight ? fillOpacity : Math.min(fillOpacity, 0.22),
      weight: isHighlight ? 3 : 1.5,
      opacity: isHighlight ? 1 : 0.75,
      dashArray: isHighlight ? undefined : '5 4'
    }

    let layer: L.Layer | null = null

    if (item.shape.type === 'circle' && !item.holes.length) {
      const [lat, lng] = percentToLatLng(item.shape.cx ?? 50, item.shape.cy ?? 50)
      layer = L.circle([lat, lng], {
        ...style,
        radius: percentRadiusToMeters(item.shape.r ?? 1)
      })
    } else {
      const outer = shapeToLatLngRing(item.shape)
      if (outer.length < 3) return
      const holes = holeRings(item.holes)
      layer =
        holes.length > 0
          ? L.polygon([outer, ...holes] as L.LatLngExpression[][], style)
          : L.polygon(outer, style)
    }

    if (!layer) return
    if (item.label) {
      ;(layer as L.Path).bindTooltip?.(item.label, {
        sticky: true,
        direction: 'top',
        opacity: 0.9
      })
    }
    layer.addTo(group)
    if ('getBounds' in layer && typeof layer.getBounds === 'function') {
      bounds.push(layer.getBounds())
    }
  })

  if (options.fitBounds) {
    if (bounds.length) {
      const merged = bounds.reduce((acc, b) => acc.extend(b), bounds[0])
      map.fitBounds(merged, { padding: [40, 40], maxZoom: 17 })
    } else {
      map.setView([GIS_BASE_LAT, GIS_BASE_LNG], 15)
    }
  }
}

const previewStyle: L.PathOptions = {
  color: '#409eff',
  fillColor: '#409eff',
  fillOpacity: 0.15,
  weight: 2,
  dashArray: '6 4',
  opacity: 0.95
}

export function renderPreviewShape(group: L.LayerGroup, shape: AreaShape | null) {
  group.clearLayers()
  if (!shape) return

  if (shape.type === 'circle') {
    const [lat, lng] = percentToLatLng(shape.cx ?? 50, shape.cy ?? 50)
    L.circle([lat, lng], {
      ...previewStyle,
      radius: percentRadiusToMeters(shape.r ?? 1)
    }).addTo(group)
    return
  }

  const ring = shapeToLatLngRing(shape)
  if (ring.length >= 3) {
    L.polygon(ring, previewStyle).addTo(group)
  }
}

const editShapeStyle: L.PathOptions = {
  color: '#409eff',
  fillColor: '#409eff',
  fillOpacity: 0.22,
  weight: 3,
  opacity: 1,
  interactive: false
}

const editHitStyle: L.PathOptions = {
  color: 'transparent',
  fillColor: '#409eff',
  fillOpacity: 0.05,
  weight: 16,
  opacity: 0,
  interactive: true
}

const handleStyle: L.CircleMarkerOptions = {
  radius: 7,
  color: '#409eff',
  fillColor: '#ffffff',
  fillOpacity: 1,
  weight: 2,
  interactive: true
}

const centerHandleStyle: L.CircleMarkerOptions = {
  ...handleStyle,
  radius: 6,
  fillColor: '#409eff',
  fillOpacity: 1
}

export interface EditableShapeHandlers {
  onBodyMouseDown: (ev: L.LeafletMouseEvent) => void
  onHandleMouseDown: (handleIndex: number, ev: L.LeafletMouseEvent) => void
}

export function renderEditableShape(
  group: L.LayerGroup,
  shape: AreaShape,
  handlers: EditableShapeHandlers
) {
  group.clearLayers()

  const bindBody = (layer: L.Path) => {
    layer.on('mousedown', (ev) => {
      L.DomEvent.stop(ev)
      handlers.onBodyMouseDown(ev)
    })
  }

  if (shape.type === 'circle') {
    const [lat, lng] = percentToLatLng(shape.cx ?? 50, shape.cy ?? 50)
    const circle = L.circle([lat, lng], {
      ...editShapeStyle,
      interactive: true,
      radius: percentRadiusToMeters(shape.r ?? 1)
    })
    bindBody(circle)
    circle.addTo(group)
  } else {
    const ring = shapeToLatLngRing(shape)
    if (ring.length >= 3) {
      if (shape.type === 'polygon') {
        const hit = L.polygon(ring, editHitStyle)
        bindBody(hit)
        hit.addTo(group)
        L.polygon(ring, editShapeStyle).addTo(group)
      } else {
        const polygon = L.polygon(ring, { ...editShapeStyle, interactive: true })
        bindBody(polygon)
        polygon.addTo(group)
      }
    }
  }

  getShapeHandles(shape).forEach((handle) => {
    const [lat, lng] = percentToLatLng(handle.x, handle.y)
    const style = handle.kind === 'center' ? centerHandleStyle : handleStyle
    const marker = L.circleMarker([lat, lng], style)
    marker.on('mousedown', (ev) => {
      L.DomEvent.stop(ev)
      handlers.onHandleMouseDown(handle.index, ev)
    })
    marker.addTo(group)
  })
}

/**
 * 静态示意底图：一张本地高质量俯视城市影像，用 imageOverlay 铺在示意经纬度范围内。
 * 不请求任何外部瓦片服务、无需 API Key、离线可用；缩放平移由 Leaflet 统一处理，
 * 坐标系、绘制叠层与 fitZones() 完全沿用现有实现。
 *
 * bounds 按 percentToLatLng 换算，覆盖 seed 区域（0~100 示意单位）并留足余量；
 * 纬度跨度按 Web Mercator 等像素比例取值，避免图片被明显拉伸。
 */
/**
 * 底图覆盖范围（示意坐标）。x/y 跨度取 225/262，使纬度跨度 / cos(基准纬度) ≈ 经度跨度，
 * 保证 1:1 影像在 Web Mercator 下不被拉伸。范围明显大于 seed 区域（0~100 单位），
 * 配合 maxBounds 把视图限制在影像内，首屏与平移缩放都不会露出灰白背景。
 */
const BASEMAP_BOUNDS = L.latLngBounds(percentToLatLng(-65, 181), percentToLatLng(160, -81))

export function createAreaGisMap(container: HTMLElement): {
  map: L.Map
  zoneLayer: L.LayerGroup
} {
  // 保证影像在最低 zoom 下也完整覆盖容器：按容器尺寸反推最小 zoom。
  // 常规视口仍为 13（不改变 fitBounds 行为），超宽视口自动抬升，避免边缘露灰白。
  const lngSpan = BASEMAP_BOUNDS.getEast() - BASEMAP_BOUNDS.getWest()
  const coverPx = Math.max(container.clientWidth, container.clientHeight) * 1.1
  const coverZoom = Math.ceil(Math.log2(coverPx / (lngSpan * (256 / 360))))
  const minZoom = Math.min(15, Math.max(13, Number.isFinite(coverZoom) ? coverZoom : 13))

  const map = L.map(container, {
    zoomControl: true,
    attributionControl: false,
    minZoom,
    // 限制过度放大：影像最多被拉伸约 2 倍，避免放大后出现马赛克
    maxZoom: 15,
    maxBounds: BASEMAP_BOUNDS,
    maxBoundsViscosity: 1.0
  }).setView([GIS_BASE_LAT, GIS_BASE_LNG], 15)

  L.imageOverlay(basemapUrl, BASEMAP_BOUNDS, { interactive: false }).addTo(map)

  const zoneLayer = L.layerGroup().addTo(map)
  return { map, zoneLayer }
}
