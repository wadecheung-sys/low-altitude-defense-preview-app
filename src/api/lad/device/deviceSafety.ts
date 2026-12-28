import type { DeviceClass } from './types'
import type { DeviceRangeFields } from '../device-info/types'

export const DEVICE_CLASS_OPTIONS = [
  { label: '侦测类设备', value: 'detection' },
  { label: '反制类设备', value: 'countermeasure' }
] as const

export function deviceClassLabel(value: DeviceClass): string {
  return DEVICE_CLASS_OPTIONS.find((option) => option.value === value)?.label || '未配置'
}

export function isValidDeviceClass(value: unknown): value is DeviceClass {
  return value === 'detection' || value === 'countermeasure'
}

/** 仅用于已有设备的原型示例，不代表经过验证的安全时长。 */
export const DEVICE_DEMO_MAX_DISPOSAL_SECONDS = 30

export const DEVICE_MAX_DISPOSAL_VALIDATION_MESSAGE = '单次最大处置时长须为大于 0 的整数秒'

/** 只用于初始化旧示例档案的类别，页面与保存校验以档案显式类别为准。 */
const COUNTERMEASURE_DEVICE_TYPES = new Set([
  '强光',
  '强光驱离',
  '无线电干扰',
  '导航诱骗',
  '高功率微波',
  '激光打击'
])

export function defaultDeviceClassForType(deviceType: string): DeviceClass {
  return COUNTERMEASURE_DEVICE_TYPES.has(deviceType) ? 'countermeasure' : 'detection'
}

export function isValidMaxDisposalSeconds(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/** 仅保存单台设备配置；实际设备计时与停止由设备控制服务负责。 */
export function validateDeviceMaxDisposalSeconds(
  deviceClass: DeviceClass,
  value: unknown
): number | undefined {
  if (deviceClass === 'detection') return undefined
  if (!isValidDeviceClass(deviceClass)) throw new Error('基础档案未配置有效的设备类别')
  if (!isValidMaxDisposalSeconds(value)) {
    throw new Error(DEVICE_MAX_DISPOSAL_VALIDATION_MESSAGE)
  }
  return value
}

/** 单台设备能力范围的取值边界与建议默认值（在「设备信息」编辑页配置，原型口径）。 */
export const DEVICE_RANGE_MIN_M = 1
export const DEVICE_RANGE_MAX_M = 100000
export const DEVICE_ANGLE_MIN_DEG = 1
export const DEVICE_ANGLE_MAX_DEG = 360
/** 反制范围张角为 360° 时表示全向设备。 */
export const DEVICE_OMNI_ANGLE_DEG = 360

export const DEVICE_RANGE_DEFAULTS = {
  detectionRangeM: 5000,
  countermeasureRangeM: 3000,
  countermeasureAngleDeg: DEVICE_OMNI_ANGLE_DEG
} as const

export function isOmnidirectionalDevice(angleDeg?: number | null): boolean {
  return angleDeg === DEVICE_OMNI_ANGLE_DEG
}

/** 按类别取默认能力范围，只返回该类别应有的字段。 */
export function defaultRangeFieldsForClass(deviceClass: DeviceClass): DeviceRangeFields {
  return deviceClass === 'detection'
    ? { detectionRangeM: DEVICE_RANGE_DEFAULTS.detectionRangeM }
    : {
        countermeasureRangeM: DEVICE_RANGE_DEFAULTS.countermeasureRangeM,
        countermeasureAngleDeg: DEVICE_RANGE_DEFAULTS.countermeasureAngleDeg
      }
}

function isValidRangeM(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= DEVICE_RANGE_MIN_M &&
    value <= DEVICE_RANGE_MAX_M
  )
}

function isValidAngleDeg(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= DEVICE_ANGLE_MIN_DEG &&
    value <= DEVICE_ANGLE_MAX_DEG
  )
}

/** 归一化能力范围：丢弃不属于该类别的字段，非法值回落默认，保证存储与展示一致。 */
export function normalizeDeviceRangeFields(
  deviceClass: DeviceClass,
  fields: DeviceRangeFields = {}
): DeviceRangeFields {
  const defaults = defaultRangeFieldsForClass(deviceClass)
  if (deviceClass === 'detection') {
    return {
      detectionRangeM: isValidRangeM(fields.detectionRangeM)
        ? fields.detectionRangeM
        : defaults.detectionRangeM
    }
  }
  return {
    countermeasureRangeM: isValidRangeM(fields.countermeasureRangeM)
      ? fields.countermeasureRangeM
      : defaults.countermeasureRangeM,
    countermeasureAngleDeg: isValidAngleDeg(fields.countermeasureAngleDeg)
      ? fields.countermeasureAngleDeg
      : defaults.countermeasureAngleDeg
  }
}
