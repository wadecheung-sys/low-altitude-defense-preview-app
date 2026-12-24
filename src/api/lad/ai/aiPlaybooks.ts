import type { AiPlaybookItem } from './types'

/**
 * 演示态测试数据集：每条 = 一组预设输入样本（态势 / 目标 / 事件）+ 一条链路步骤清单，
 * 按数据集定义的环节（覆盖发现 / 评估 / 处置 / 结束）串联已登记的智能应用，每步选一个预设场景，
 * 上一环结论作为下一环的链路上下文写入研判记录。
 * 每步附 expected 预期输出，与实际结论并列展示，是否符合预期由人工复核确认（不伪造自动判定）。
 * 用于原型编码阶段表达「数据集 → 批量试运行 → 研判记录 → 人工复核」的验证思路，
 * 不实现任何调度或自动执行能力。
 */
export const AI_PLAYBOOKS: AiPlaybookItem[] = [
  {
    id: 'ai-play-01',
    code: 'PB-APPROACH',
    name: '核岛方向抵近',
    situation: '非合作目标从预警区向核心区高速抵近',
    description: '从多源识别、意图预测到威胁判级与预案推荐，完整走一遍发现—评估—处置—结束链路。',
    expected: '预期：判级为超高危，产出驱离预案建议与复盘摘要，各环节结论可沿证据链追溯',
    targetId: 'UAV-20261224-0031',
    eventId: 'EVT-20261224-0031',
    steps: [
      {
        appId: 'ai-app-01',
        scenarioId: 'fuse-approach',
        stage: '发现',
        note: '先由多源观测建立统一目标身份',
        expected: '预期：统一目标身份为小型多旋翼，型号推断与名单比对结论一致'
      },
      {
        appId: 'ai-app-02',
        scenarioId: 'traj-intrusion',
        stage: '发现',
        note: '基于连续航迹给出侵入概率与意图标签',
        expected: '预期：预测 30s 内进入识别处置区，侵入概率高于 0.8'
      },
      {
        appId: 'ai-app-03',
        scenarioId: 'risk-critical',
        stage: '评估',
        note: '融合区域与名单信息输出威胁等级和判级依据',
        expected: '预期：判级为超高危，依据含黑名单命中与区域语义'
      },
      {
        appId: 'ai-app-06',
        scenarioId: 'plan-drive',
        stage: '处置',
        note: '按威胁等级与设备状态推荐处置预案',
        expected: '预期：推荐无线电驱离类预案并给出匹配度，等待人工确认后执行'
      },
      {
        appId: 'ai-app-07',
        scenarioId: 'report-normal',
        stage: '结束',
        note: '归档阶段生成事件复盘摘要',
        expected: '预期：输出处置时间线、成效对比与改进建议，供人工修订归档'
      }
    ]
  },
  {
    id: 'ai-play-02',
    code: 'PB-SWARM',
    name: '4 机协同蜂群',
    situation: '多机编队协同机动进入预警区',
    description: '重点展示蜂群识别、威胁研判与面向编队的处置模式推荐。',
    expected: '预期：判定 4 机协同蜂群并给出高危判级与备用设备处置建议，完成复盘归档',
    targetId: 'UAV-20261224-0044',
    eventId: 'EVT-20261224-0044',
    steps: [
      {
        appId: 'ai-app-01',
        scenarioId: 'fuse-swarm',
        stage: '发现',
        note: '多源观测关联出多个独立目标',
        expected: '预期：关联出 4 个独立目标身份，航迹簇间距稳定'
      },
      {
        appId: 'ai-app-04',
        scenarioId: 'swarm-4',
        stage: '评估',
        note: '识别编队规模与协同度',
        expected: '预期：判定为协同蜂群，编队规模 4，协同度高于 0.85'
      },
      {
        appId: 'ai-app-03',
        scenarioId: 'risk-high',
        stage: '评估',
        note: '按蜂群特征上调威胁判级',
        expected: '预期：判级为高危，建议联动面杀伤类处置资源'
      },
      {
        appId: 'ai-app-06',
        scenarioId: 'plan-backup',
        stage: '处置',
        note: '在备用设备状态下给出联动处置建议',
        expected: '预期：主设备离线时推荐备用设备，需人工确认切换'
      },
      {
        appId: 'ai-app-07',
        scenarioId: 'report-multi',
        stage: '结束',
        note: '归纳多目标并发处置过程',
        expected: '预期：输出并发处置复盘，标注资源冲突与预案优先级改进建议'
      }
    ]
  },
  {
    id: 'ai-play-03',
    code: 'PB-EO-FALSE',
    name: '光电虚警复核',
    situation: '观测源缺失、疑似鸟类虚警',
    description: '展示降级识别、光电复核与低威胁判级，体现证据链与来源可信度的作用。',
    expected: '预期：虚警被光电复核排除，判级降为无危并归档复盘，不进入处置环节',
    targetId: 'UAV-20261224-0052',
    eventId: 'EVT-20261224-0052',
    steps: [
      {
        appId: 'ai-app-01',
        scenarioId: 'fuse-degraded',
        stage: '发现',
        note: '观测源缺失时降级为雷达单源识别',
        expected: '预期：降级为单源识别并下调置信度，建议补充光电复核'
      },
      {
        appId: 'ai-app-05',
        scenarioId: 'eo-bird',
        stage: '评估',
        note: '光电图像复核排除小型多旋翼',
        expected: '预期：复核为鸟类目标，判定雷达虚警'
      },
      {
        appId: 'ai-app-03',
        scenarioId: 'risk-false-alarm',
        stage: '评估',
        note: '结合复核结论下调威胁等级',
        expected: '预期：判级降为无危，建议关闭该航迹告警、不触发处置'
      },
      {
        appId: 'ai-app-07',
        scenarioId: 'report-normal',
        stage: '结束',
        note: '归档虚警复核过程与依据',
        expected: '预期：输出虚警复核复盘，记录降级识别与复核依据'
      }
    ]
  }
]

export function getAiPlaybook(id: string): AiPlaybookItem | undefined {
  return AI_PLAYBOOKS.find((item) => item.id === id)
}
