import type {
  DeviceArchiveConfigurableItem,
  DeviceArchiveIndicator,
  DeviceClass
} from '../device/types'
import type { LadDeviceTypeLabel } from '@/constants/deviceTypes'

/** 设备类型（筛选项 / 列表展示） */
export type DeviceInfoKind = LadDeviceTypeLabel

export interface DeviceInfoItem {
  id: string
  deviceId: string
  deviceName: string
  archiveInfo: string
  archiveId?: string
  deviceType: DeviceInfoKind | string
  deployLocation: string
  ipAddress: string
  serialNo: string
  lastHeartbeat: string
  personInCharge: string
  updatedAt: string
}

export interface DeviceInfoQuery {
  pageIndex?: number
  pageSize?: number
  deviceId?: string
  deviceName?: string
  deviceType?: string
  deployLocation?: string
  ipAddress?: string
  serialNo?: string
  lastHeartbeatStart?: string
  lastHeartbeatEnd?: string
  personInCharge?: string
}

export interface DeviceInfoListResult {
  list: DeviceInfoItem[]
  total: number
}

/** 设备部署与 GIS 扩展信息 */
export interface DeviceInfoDeployment {
  /** 设备实拍图；为空时由界面展示雷达语义占位符 */
  imageUrl: string
  /** 详细部署地址（补充 deployLocation） */
  deployAddress: string
  longitude: number
  latitude: number
  /** 示意地图平面坐标 0–100% */
  mapX: number
  mapY: number
  deviceIcon: string
  /** 管制范围（米） */
  controlRangeM: number
  contactPhone: string
}

/** 本设备扩展信息（非 IP/序列号等核心台账字段） */
export interface DeviceExtendedField {
  id: string
  /** 信息项名称 */
  label: string
  value: string
}

/** 关联设备档案摘要（设备规格与可配置项定义） */
export interface DeviceLinkedArchive {
  deviceClass: DeviceClass
  id: string
  archiveNo: string
  archiveName: string
  deviceType: string
  vendor: string
  deviceModel: string
  imageUrl: string | null
  specifications: DeviceArchiveIndicator[]
  configurableItems: DeviceArchiveConfigurableItem[]
}

/** 设备级可配置项当前值（key → value） */
export type DeviceConfigValues = Record<string, string>

/**
 * 单台设备的能力范围（在「设备信息」编辑页配置）。
 * 按关联基础档案的设备类别只启用对应字段，编辑页与保存链路共用同一套归一化口径。
 */
export interface DeviceRangeFields {
  /** 侦测类设备：侦测范围，单位 m */
  detectionRangeM?: number
  /** 反制类设备：反制范围，单位 m */
  countermeasureRangeM?: number
  /** 反制类设备：反制范围张角，单位 °；360 为全向设备 */
  countermeasureAngleDeg?: number
}

export interface DeviceInfoDetail extends DeviceInfoItem, DeviceInfoDeployment, DeviceRangeFields {
  /** 单台反制设备的时长上限，单位秒。 */
  maxDisposalSeconds?: number
  remark: string
  linkedArchive: DeviceLinkedArchive | null
  extendedFields: DeviceExtendedField[]
  deviceConfigValues?: DeviceConfigValues
  /** 是否支持设备自检 */
  supportsSelfCheck?: boolean
}

export type {
  DeviceSelfCheckItem,
  DeviceSelfCheckItemStatus,
  DeviceSelfCheckOverall,
  DeviceSelfCheckResult
} from './deviceSelfCheck'

export type DeviceInfoSavePayload = {
  maxDisposalSeconds?: number
  id?: string
  deviceId?: string
  deviceName: string
  archiveInfo: string
  archiveId?: string
  deviceType: string
  deployLocation: string
  deployAddress?: string
  ipAddress: string
  serialNo: string
  personInCharge: string
  contactPhone?: string
  longitude?: number
  latitude?: number
  mapX?: number
  mapY?: number
  deviceIcon?: string
  imageUrl?: string
  controlRangeM?: number
  remark?: string
  extendedFields?: DeviceExtendedField[]
  /** 设备级可配置项取值 */
  deviceConfigValues?: DeviceConfigValues
} & DeviceRangeFields
