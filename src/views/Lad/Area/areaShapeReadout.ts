import type { AreaShape, AreaShapeType } from '@/api/lad/area/types'
import {
  METERS_PER_PERCENT_RADIUS,
  latLngToPercentExact,
  metersToPercentDelta,
  metersToPercentRadius,
  percentDeltaToMeters,
  percentRadiusToMeters,
  percentToLatLng
} from './areaGisCoords'

/**
 * 「绘制数据」读数与数值录入兜底。
 * 换算统一走 areaGisCoords，保证展示值、录入反算值与地图渲染使用同一套常量。
 */

export interface ShapeReadoutField {
  /** 字段标识，applyReadoutField 据此反算到 AreaShape 的对应属性。 */
  key: string
  label: string
  value: number
  unit: string
  min: number
  max: number
  precision: number
  step: number
}

export interface AreaShapeReadout {
  typeLabel: string
  fields: ShapeReadoutField[]
}

const TYPE_LABEL: Record<AreaShapeType, string> = {
  rect: '矩形',
  circle: '圆形',
  polygon: '多边形'
}

const LAT_SPEC = { unit: '°', min: -90, max: 90, precision: 6, step: 0.0001 }
const LNG_SPEC = { unit: '°', min: -180, max: 180, precision: 6, step: 0.0001 }
const LENGTH_SPEC = { unit: 'm', min: 0.1, max: 100000, precision: 1, step: 10 }
const RADIUS_SPEC = {
  unit: 'm',
  min: METERS_PER_PERCENT_RADIUS,
  max: 100000,
  precision: 1,
  step: 10
}

function rounded(n: number, precision = 6): number {
  const p = 10 ** precision
  return Math.round(n * p) / p
}

function field(
  key: string,
  label: string,
  value: number,
  spec: typeof LAT_SPEC
): ShapeReadoutField {
  return { key, label, value, ...spec }
}

function centerLatLng(shape: AreaShape): [number, number] | null {
  if (shape.type === 'rect') {
    return percentToLatLng(
      (shape.x ?? 0) + (shape.width ?? 0) / 2,
      (shape.y ?? 0) + (shape.height ?? 0) / 2
    )
  }
  if (shape.type === 'circle') {
    return percentToLatLng(shape.cx ?? 50, shape.cy ?? 50)
  }
  return null
}

export function buildShapeReadout(shape: AreaShape | null | undefined): AreaShapeReadout | null {
  if (!shape) return null
  const fields: ShapeReadoutField[] = []

  const center = centerLatLng(shape)
  if (center) {
    fields.push(field('centerLat', '中心点纬度', rounded(center[0]), LAT_SPEC))
    fields.push(field('centerLng', '中心点经度', rounded(center[1]), LNG_SPEC))
  }

  if (shape.type === 'rect') {
    const { eastWest, northSouth } = percentDeltaToMeters(shape.width ?? 0, shape.height ?? 0)
    fields.push(field('edgeEastWest', '边长·东西', rounded(eastWest, 1), LENGTH_SPEC))
    fields.push(field('edgeNorthSouth', '边长·南北', rounded(northSouth, 1), LENGTH_SPEC))
  } else if (shape.type === 'circle') {
    fields.push(field('radiusM', '半径', percentRadiusToMeters(shape.r ?? 0), RADIUS_SPEC))
  } else {
    ;(shape.points ?? []).forEach((p, i) => {
      const [lat, lng] = percentToLatLng(p.x, p.y)
      fields.push(field(`p${i + 1}Lat`, `顶点 ${i + 1} 纬度`, rounded(lat), LAT_SPEC))
      fields.push(field(`p${i + 1}Lng`, `顶点 ${i + 1} 经度`, rounded(lng), LNG_SPEC))
    })
  }

  return { typeLabel: TYPE_LABEL[shape.type] ?? shape.type, fields }
}

/**
 * 把录入的读数反算回示意坐标，返回新的 AreaShape。
 * 中心点类字段保持形状尺寸平移，尺寸类字段保持中心点不变，避免改一项带动另一项。
 */
export function applyReadoutField(shape: AreaShape, key: string, value: number): AreaShape {
  if (!Number.isFinite(value)) return shape

  if (shape.type === 'rect') {
    const w = shape.width ?? 0
    const h = shape.height ?? 0
    const cx = (shape.x ?? 0) + w / 2
    const cy = (shape.y ?? 0) + h / 2

    if (key === 'centerLat' || key === 'centerLng') {
      const [lat, lng] = percentToLatLng(cx, cy)
      const p = latLngToPercentExact(
        key === 'centerLat' ? value : lat,
        key === 'centerLng' ? value : lng
      )
      return { ...shape, x: p.x - w / 2, y: p.y - h / 2 }
    }
    if (key === 'edgeEastWest' || key === 'edgeNorthSouth') {
      const d = metersToPercentDelta(
        key === 'edgeEastWest' ? value : 0,
        key === 'edgeNorthSouth' ? value : 0
      )
      const nw = key === 'edgeEastWest' ? d.dx : w
      const nh = key === 'edgeNorthSouth' ? d.dy : h
      return { ...shape, x: cx - nw / 2, y: cy - nh / 2, width: nw, height: nh }
    }
    return shape
  }

  if (shape.type === 'circle') {
    if (key === 'centerLat' || key === 'centerLng') {
      const [lat, lng] = percentToLatLng(shape.cx ?? 50, shape.cy ?? 50)
      const p = latLngToPercentExact(
        key === 'centerLat' ? value : lat,
        key === 'centerLng' ? value : lng
      )
      return { ...shape, cx: p.x, cy: p.y }
    }
    if (key === 'radiusM') return { ...shape, r: metersToPercentRadius(value) }
    return shape
  }

  const match = /^p(\d+)(Lat|Lng)$/.exec(key)
  if (match && shape.points?.length) {
    const index = Number(match[1]) - 1
    if (index >= 0 && index < shape.points.length) {
      const [lat, lng] = percentToLatLng(shape.points[index].x, shape.points[index].y)
      const p = latLngToPercentExact(
        match[2] === 'Lat' ? value : lat,
        match[2] === 'Lng' ? value : lng
      )
      return {
        ...shape,
        points: shape.points.map((pt, i) => (i === index ? { ...pt, ...p } : pt))
      }
    }
  }
  return shape
}
