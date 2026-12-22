/** 档案树分类（左侧树） */
export type DeviceArchiveCategory = 'all' | 'radar' | 'radio' | 'counter' | 'eo' | 'camera'

/** 业务类别，与雷达、干扰等设备类型及档案树分类分别维护。 */
export type DeviceClass = 'detection' | 'countermeasure'

/** 设备类别相关的能力范围；按类别只启用对应字段，编辑页与保存链路共用。 */
export interface DeviceArchiveRangeFields {
  /** 侦测类设备：侦测范围，单位 m */
  detectionRangeM?: number
  /** 反制类设备：反制范围，单位 m */
  countermeasureRangeM?: number
  /** 反制类设备：反制范围张角，单位 °；360 为全向设备 */
  countermeasureAngleDeg?: number
}

/** 列表记录 */
export interface DeviceArchiveItem {
  id: string
  archiveNo: string
  archiveName: string
  deviceType: string
  deviceClass: DeviceClass
  vendor: string
  deviceModel: string
  enabled: boolean
  category: Exclude<DeviceArchiveCategory, 'all'>
  updatedAt: string
}

export interface DeviceArchiveQuery {
  pageIndex?: number
  pageSize?: number
  category?: DeviceArchiveCategory
  archiveNo?: string
  archiveName?: string
  deviceType?: string
  vendor?: string
  deviceModel?: string
  status?: 'enabled' | 'disabled'
}

export interface DeviceArchiveListResult {
  list: DeviceArchiveItem[]
  total: number
}

export interface DeviceArchiveIndicator {
  id: string
  item: string
  unit: string
  value: string
}

/** 可配置项作用域：device=设备部署时可设定；runtime=指挥大屏运行时控制 */
export type DeviceConfigItemScope = 'device' | 'runtime'

export interface DeviceArchiveConfigurableItem {
  id: string
  key: string
  label: string
  unit: string
  scope: DeviceConfigItemScope
  /** 能力范围或说明 */
  hint?: string
  /** 设备级可配置项在档案中的建议默认值 */
  defaultValue?: string
}

export interface DeviceArchiveAttachment {
  id: string
  name: string
  size: number
  dataUrl: string
}

export interface DeviceArchiveDetail extends DeviceArchiveItem, DeviceArchiveRangeFields {
  remark: string
  imageUrl: string | null
  /** 设备规格（说明书固定参数，不可随单台设备变更） */
  attachments?: DeviceArchiveAttachment[]
  specifications: DeviceArchiveIndicator[]
  /** 可配置项定义（区分设备级与运行时） */
  configurableItems: DeviceArchiveConfigurableItem[]
}

export type DeviceArchiveSavePayload = Pick<
  DeviceArchiveItem,
  'archiveName' | 'deviceType' | 'deviceClass' | 'vendor' | 'deviceModel' | 'enabled' | 'category'
> & {
  id?: string
  archiveNo?: string
  remark?: string
  imageUrl?: string | null
  attachments?: DeviceArchiveAttachment[]
  specifications: DeviceArchiveIndicator[]
} & DeviceArchiveRangeFields

export interface DeviceArchiveEnabledPayload {
  ids: string[]
  enabled: boolean
}
