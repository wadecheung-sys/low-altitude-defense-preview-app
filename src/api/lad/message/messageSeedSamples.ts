import type { EventAttributeEventType } from '@/api/lad/system/types'

/** 「禁打避让」信息提示模板（仅消息中心展示，不关联事件属性模板） */
export const NO_STRIKE_AVOIDANCE_TEMPLATES = {
  deviceInvalid: '紧急避让大飞机设备{设备编码}，{反制类型名称}启用无效',
  devicePaused: '紧急避让大飞机设备{设备编码}，{反制类型名称}功能暂停',
  areaInvalid: '紧急避让禁打区域{区域名称}，{反制类型名称}启用无效',
  areaPaused: '紧急避让禁打区域{区域名称}，{反制类型名称}功能暂停'
} as const

export type NoStrikeAvoidanceTemplateKey = keyof typeof NO_STRIKE_AVOIDANCE_TEMPLATES

/** 「禁打避让」演示样本：大飞机设备避让 / 禁打区域避让 × 启用无效 / 功能暂停 */
export const NO_STRIKE_AVOIDANCE_SAMPLES: {
  templateKey: NoStrikeAvoidanceTemplateKey
  pushedAt: string
  values: Record<string, string>
}[] = [
  {
    templateKey: 'deviceInvalid',
    pushedAt: '2024-03-05 16:42:10',
    values: { 设备编码: '780A1B', 反制类型名称: '导航诱骗' }
  },
  {
    templateKey: 'deviceInvalid',
    pushedAt: '2024-03-05 14:05:26',
    values: { 设备编码: '7808E2', 反制类型名称: '导航诱骗' }
  },
  {
    templateKey: 'devicePaused',
    pushedAt: '2024-03-05 16:45:33',
    values: { 设备编码: '780C2D', 反制类型名称: '导航诱骗' }
  },
  {
    templateKey: 'devicePaused',
    pushedAt: '2024-03-05 14:12:48',
    values: { 设备编码: '780A1B', 反制类型名称: '微波打击' }
  },
  {
    templateKey: 'areaInvalid',
    pushedAt: '2024-03-05 16:38:05',
    values: { 区域名称: '居民楼A座', 反制类型名称: '微波打击' }
  },
  {
    templateKey: 'areaInvalid',
    pushedAt: '2024-03-05 13:56:19',
    values: { 区域名称: '居民楼B座', 反制类型名称: '微波打击' }
  },
  {
    templateKey: 'areaPaused',
    pushedAt: '2024-03-05 16:50:12',
    values: { 区域名称: '居民楼A座', 反制类型名称: '微波打击' }
  },
  {
    templateKey: 'areaPaused',
    pushedAt: '2024-03-05 14:16:40',
    values: { 区域名称: '居民楼B座', 反制类型名称: '导航诱骗' }
  }
]

/** 各事件类型演示占位符（与处置时间链摘要模板一致） */
export const MESSAGE_PLACEHOLDER_SAMPLES: Record<
  EventAttributeEventType,
  Record<string, string>[]
> = {
  独立发现: [
    {
      时间: '2024-03-05 14:18:42',
      设备类型: '探测设备',
      设备名称: '无线电-02',
      设备ID: 'DEV-0003'
    },
    {
      时间: '2024-03-05 11:02:10',
      设备类型: '探测设备',
      设备名称: '无线电-02',
      设备ID: 'DEV-0012'
    }
  ],
  多源融合: [
    {
      时间: '2024-03-05 14:18:54',
      目标类型: '合作式无人机'
    },
    {
      时间: '2024-03-05 11:02:18',
      目标类型: '合作式无人机'
    }
  ],
  无危: [
    {
      时间: '2024-03-05 08:12:00',
      目标型号: 'DJI Mavic 3',
      目标ID: 'TG-2024-0108',
      规则名称: '白名单通行规则'
    }
  ],
  低危: [
    {
      时间: '2024-03-05 14:18:59',
      目标型号: 'DJI Air 3',
      目标ID: 'TG-2024-0003',
      规则名称: '无人机设备监测'
    }
  ],
  中危: [
    {
      时间: '2024-03-05 15:10:08',
      目标型号: 'Autel EVO II',
      目标ID: 'TG-2024-0003',
      规则名称: '核心区徘徊规则'
    }
  ],
  高危: [
    {
      时间: '2024-03-05 10:30:00',
      目标型号: 'DJI Matrice 300 RTK',
      目标ID: 'TG-2024-0001',
      规则名称: '核心区入侵规则'
    }
  ],
  人工处置: [
    {
      时间: '2024-03-05 14:23:18',
      目标型号: 'DJI Mini 4 Pro',
      目标ID: 'TG-2024-0004',
      反制动作: '定向驱离',
      设备名称: '干扰-01'
    }
  ],
  自动处置: [
    {
      时间: '2024-03-05 10:01:02',
      目标型号: 'DJI Phantom 4 RTK',
      目标ID: 'TG-2024-0005',
      规则名称: '非合作式无人机入侵反制',
      反制动作: '定向驱离',
      设备名称: '干扰-01'
    }
  ],
  '驱离/自离': [
    {
      时间: '2024-03-05 14:25:30',
      编码: 'TG-2024-0003',
      逗留时间: '00:06:35'
    },
    {
      时间: '2024-03-05 11:08:00',
      编码: 'TG-2024-0012',
      逗留时间: '00:04:50'
    }
  ],
  迫降: [
    {
      时间: '2024-03-04 13:15:00',
      编码: 'TG-2024-0003',
      逗留时间: '00:08:12'
    }
  ],
  打击: [
    {
      时间: '2024-03-05 17:22:10',
      编码: 'TG-2024-0008',
      逗留时间: '00:05:40'
    }
  ],
  上线: [
    {
      时间: '2024-03-05 09:20:15',
      设备名称: '干扰-01',
      设备状态: '在线'
    },
    {
      时间: '2024-03-05 14:05:33',
      设备名称: '雷达-02',
      设备状态: '在线'
    }
  ],
  离线: [
    {
      时间: '2024-03-05 11:15:06',
      设备名称: '光电-03',
      设备状态: '离线'
    },
    {
      时间: '2024-03-05 08:56:02',
      设备名称: '无线电-05',
      设备状态: '离线'
    }
  ]
}
