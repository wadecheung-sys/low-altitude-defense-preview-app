<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElTag } from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import {
  AI_CAPABILITY_CATEGORIES,
  AI_STAGES,
  AI_TRIGGER_MODES,
  getAiAppListApi,
  getAiDataSourceListApi,
  getAiRoadmapListApi
} from '@/api/lad/ai'
import type { AiAppItem, AiDataSourceItem, AiRoadmapItem } from '@/api/lad/ai'
import AiAppDetailDialog from './components/AiAppDetailDialog.vue'

defineOptions({ name: 'LadAiCapabilityMap' })

const apps = ref<AiAppItem[]>([])
const dataSources = ref<AiDataSourceItem[]>([])
const roadmap = ref<AiRoadmapItem[]>([])
const detailVisible = ref(false)
const activeApp = ref<AiAppItem | null>(null)

const categories = AI_CAPABILITY_CATEGORIES
const stages = AI_STAGES
const triggerModes = AI_TRIGGER_MODES

const runningCount = computed(() => apps.value.filter((item) => item.status === '运行中').length)
const coveredStages = computed(
  () => stages.filter((stage) => apps.value.some((item) => item.stage === stage)).length
)
const coveredCells = computed(() =>
  stages.reduce(
    (sum, stage) =>
      sum +
      categories.filter((cat) => apps.value.some((a) => a.stage === stage && a.category === cat))
        .length,
    0
  )
)

const findApp = (stage: string, category: string) =>
  apps.value.find((item) => item.stage === stage && item.category === category)

const appsByTrigger = (mode: string) => apps.value.filter((item) => item.triggerMode === mode)

const appName = (id: string) => apps.value.find((item) => item.id === id)?.appName || id

const openDetail = (app: AiAppItem) => {
  activeApp.value = app
  detailVisible.value = true
}

onMounted(async () => {
  const [appRes, dsRes, roadmapRes] = await Promise.all([
    getAiAppListApi({ pageIndex: 1, pageSize: 100 }),
    getAiDataSourceListApi(),
    getAiRoadmapListApi()
  ])
  apps.value = appRes.data.list
  dataSources.value = dsRes.data
  roadmap.value = roadmapRes.data
})
</script>

<template>
  <ContentWrap>
    <div class="ai-cap-overview">
      <div class="ai-cap-overview__item">
        <span class="ai-cap-overview__label">已登记能力</span>
        <strong>{{ apps.length || '—' }}</strong>
        <span class="ai-cap-overview__sub">运行中 {{ runningCount || '—' }}</span>
      </div>
      <div class="ai-cap-overview__item">
        <span class="ai-cap-overview__label">覆盖环节</span>
        <strong>{{ coveredStages || '—' }} / {{ stages.length }}</strong>
        <span class="ai-cap-overview__sub">发现—评估—处置—结束</span>
      </div>
      <div class="ai-cap-overview__item">
        <span class="ai-cap-overview__label">能力类别</span>
        <strong>{{ categories.length }}</strong>
        <span class="ai-cap-overview__sub">已落位 {{ coveredCells }} 格</span>
      </div>
      <div class="ai-cap-overview__item">
        <span class="ai-cap-overview__label">接入数据源</span>
        <strong>{{ dataSources.length || '—' }}</strong>
        <span class="ai-cap-overview__sub">含来源标识与时间语义</span>
      </div>
      <div class="ai-cap-overview__item">
        <span class="ai-cap-overview__label">规划中能力</span>
        <strong>{{ roadmap.length || '—' }}</strong>
        <span class="ai-cap-overview__sub">覆盖缺口显式呈现</span>
      </div>
    </div>

    <section class="ai-cap-section">
      <div class="ai-cap-section__head">
        <h3>能力覆盖矩阵</h3>
        <span>按作用环节 × 能力类别落位，点击应用查看输入契约与证据口径</span>
      </div>
      <div class="ai-cap-matrix-wrap">
        <table class="ai-cap-matrix">
          <thead>
            <tr>
              <th>作用环节</th>
              <th v-for="cat in categories" :key="cat">{{ cat }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="stage in stages" :key="stage">
              <td class="ai-cap-matrix__stage">{{ stage }}</td>
              <td v-for="cat in categories" :key="cat" class="ai-cap-matrix__cell">
                <button
                  v-if="findApp(stage, cat)"
                  type="button"
                  class="ai-cap-cell"
                  :class="{ 'ai-cap-cell--off': findApp(stage, cat)?.status !== '运行中' }"
                  @click="openDetail(findApp(stage, cat)!)"
                >
                  <span class="ai-cap-cell__name">{{ findApp(stage, cat)?.appName }}</span>
                  <span class="ai-cap-cell__meta">
                    <ElTag
                      size="small"
                      effect="dark"
                      round
                      :type="findApp(stage, cat)?.status === '运行中' ? 'success' : 'info'"
                    >
                      {{ findApp(stage, cat)?.status }}
                    </ElTag>
                    <span class="ai-cap-cell__trigger">{{ findApp(stage, cat)?.triggerMode }}</span>
                  </span>
                </button>
                <span v-else class="ai-cap-matrix__empty">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="ai-cap-section">
      <div class="ai-cap-section__head">
        <h3>触发方式</h3>
        <span>正式形态由业务主流程按事件触发，本演示原型不实现调度</span>
      </div>
      <div class="ai-cap-triggers">
        <div v-for="mode in triggerModes" :key="mode" class="ai-cap-trigger">
          <div class="ai-cap-trigger__title">{{ mode }}（{{ appsByTrigger(mode).length }}）</div>
          <div class="ai-cap-trigger__tags">
            <ElTag v-for="app in appsByTrigger(mode)" :key="app.id" size="small" effect="plain">
              {{ app.appName }}
            </ElTag>
            <span v-if="!appsByTrigger(mode).length" class="ai-cap-trigger__empty">暂无</span>
          </div>
        </div>
      </div>
    </section>

    <section class="ai-cap-section">
      <div class="ai-cap-section__head">
        <h3>数据源接入</h3>
        <span>沿用多源信息融合方案的来源标识与时间语义口径</span>
      </div>
      <div class="ai-cap-sources">
        <div v-for="ds in dataSources" :key="ds.id" class="ai-cap-source">
          <div class="ai-cap-source__head">
            <ElTag size="small" effect="dark" type="primary">{{ ds.code }}</ElTag>
            <strong>{{ ds.name }}</strong>
            <span class="ai-cap-source__channel">{{ ds.channel }}</span>
          </div>
          <div class="ai-cap-source__row"><span>时间语义</span>{{ ds.timeSemantic }}</div>
          <div class="ai-cap-source__row"><span>观测窗口</span>{{ ds.observationWindow }}</div>
          <div class="ai-cap-source__row">
            <span>消费应用</span>
            <span class="ai-cap-source__apps">
              <ElTag v-for="id in ds.relatedAppIds" :key="id" size="small" effect="plain">
                {{ appName(id) }}
              </ElTag>
            </span>
          </div>
          <div class="ai-cap-source__degrade">降级：{{ ds.degradeNote }}</div>
        </div>
      </div>
    </section>

    <section class="ai-cap-section">
      <div class="ai-cap-section__head">
        <h3>规划中能力</h3>
        <span>显式标注覆盖缺口，避免把演示态能力理解为全覆盖</span>
      </div>
      <div class="ai-cap-roadmap">
        <div v-for="item in roadmap" :key="item.id" class="ai-cap-roadmap__item">
          <div class="ai-cap-roadmap__head">
            <strong>{{ item.name }}</strong>
            <ElTag size="small" effect="light" type="warning">{{ item.expected }}</ElTag>
          </div>
          <div class="ai-cap-roadmap__meta">{{ item.stage }}环节 · {{ item.category }}</div>
          <p>{{ item.description }}</p>
        </div>
      </div>
    </section>

    <AiAppDetailDialog v-if="detailVisible" v-model="detailVisible" :app="activeApp" />
  </ContentWrap>
</template>

<style scoped lang="less">
.ai-cap-overview {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 18px;

  &__item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px 14px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    background: var(--el-fill-color-blank);
  }

  &__label {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  strong {
    color: var(--el-text-color-primary);
    font-size: 22px;
    font-weight: 500;
  }

  &__sub {
    color: var(--el-text-color-placeholder);
    font-size: 12px;
  }
}

.ai-cap-section {
  margin-bottom: 22px;

  &__head {
    display: flex;
    align-items: baseline;
    gap: 12px;
    margin-bottom: 10px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    h3 {
      margin: 0;
      color: var(--el-text-color-primary);
      font-size: 14px;
      font-weight: 500;
    }

    span {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }
  }
}

.ai-cap-matrix-wrap {
  overflow-x: auto;
}

.ai-cap-matrix {
  width: 100%;
  border-collapse: collapse;
  min-width: 900px;
  font-size: 12px;

  th,
  td {
    border: 1px solid var(--el-border-color-lighter);
    padding: 8px;
    text-align: left;
    vertical-align: top;
  }

  th {
    background: var(--el-fill-color-light);
    color: var(--el-text-color-regular);
    font-weight: 500;
    white-space: nowrap;
  }

  &__stage {
    width: 76px;
    background: var(--el-fill-color-blank);
    color: var(--el-text-color-primary);
    font-weight: 500;
    white-space: nowrap;
  }

  &__cell {
    width: 140px;
  }

  &__empty {
    color: var(--el-text-color-placeholder);
  }
}

.ai-cap-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 6px;
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 6px;
  background: var(--el-color-primary-light-9);
  cursor: pointer;
  text-align: left;

  &:hover {
    border-color: var(--el-color-primary);
  }

  &--off {
    border-color: var(--el-border-color-lighter);
    background: var(--el-fill-color-light);
  }

  &__name {
    color: var(--el-text-color-primary);
    font-size: 12px;
    line-height: 1.4;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  &__trigger {
    color: var(--el-text-color-secondary);
    font-size: 11px;
  }
}

.ai-cap-triggers,
.ai-cap-sources,
.ai-cap-roadmap {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}

.ai-cap-trigger,
.ai-cap-source,
.ai-cap-roadmap__item {
  padding: 12px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
}

.ai-cap-trigger {
  &__title {
    margin-bottom: 8px;
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 500;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__empty {
    color: var(--el-text-color-placeholder);
    font-size: 12px;
  }
}

.ai-cap-source {
  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    strong {
      color: var(--el-text-color-primary);
      font-size: 13px;
      font-weight: 500;
    }
  }

  &__channel {
    margin-left: auto;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__row {
    display: flex;
    gap: 8px;
    margin-bottom: 5px;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;

    > span:first-child {
      flex: 0 0 60px;
      color: var(--el-text-color-secondary);
    }
  }

  &__apps {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  &__degrade {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed var(--el-border-color-lighter);
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }
}

.ai-cap-roadmap {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;

    strong {
      color: var(--el-text-color-primary);
      font-size: 13px;
      font-weight: 500;
    }
  }

  &__meta {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  p {
    margin: 6px 0 0;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;
  }
}
</style>
