import type { AiDataSourceItem } from './types'

/**
 * 演示态数据源接入视图：沿用《低空防御多源信息融合方案》的来源标识与时间语义口径。
 * 仅用于说明「数据从哪来 → 哪些应用消费 → 缺失时如何降级」，不代表真实设备接入。
 */
export const AI_DATA_SOURCES: AiDataSourceItem[] = [
  {
    id: 'ai-ds-01',
    code: 'R-01',
    name: '雷达点迹',
    channel: '探测',
    timeSemantic: '北京时间，点迹时间戳精度 100ms',
    observationWindow: '连续扫描，周期 2s',
    relatedAppIds: ['ai-app-01', 'ai-app-02', 'ai-app-04'],
    degradeNote: '单源可用时降级为航迹外推，识别置信度下调并标注来源'
  },
  {
    id: 'ai-ds-02',
    code: 'EO-03',
    name: '光电视频帧',
    channel: '复核',
    timeSemantic: '北京时间，帧序列按拍摄时刻排序',
    observationWindow: '目标进入视场后连续取帧',
    relatedAppIds: ['ai-app-01', 'ai-app-05'],
    degradeNote: '夜间或弱光时切换红外截图，外形特征项标记为待人工复核'
  },
  {
    id: 'ai-ds-03',
    code: 'ADS-B',
    name: '广播式自动相关监视',
    channel: '合作目标',
    timeSemantic: '北京时间，报文接收时刻与位置时刻分离标注',
    observationWindow: '按距离筛选范围持续接收',
    relatedAppIds: ['ai-app-01', 'ai-app-03'],
    degradeNote: '合作目标报文缺失时按非合作目标处理，名单匹配项不参与判级'
  },
  {
    id: 'ai-ds-04',
    code: 'RF-02',
    name: '无线侦测 / Remote ID',
    channel: '探测',
    timeSemantic: '北京时间，侦测窗口与跳频序列对齐',
    observationWindow: '按频段驻留时间分片',
    relatedAppIds: ['ai-app-01', 'ai-app-04', 'ai-app-06'],
    degradeNote: '侦测源缺失时由雷达航迹补足空间分布，协同度评分不计入'
  }
]

export function aiDataSourceOptions(): { label: string; value: string }[] {
  return AI_DATA_SOURCES.map((item) => ({ label: `${item.code} · ${item.name}`, value: item.id }))
}
