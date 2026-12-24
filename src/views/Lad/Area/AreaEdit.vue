<script setup lang="ts">
import {
  deleteAreaRegionApi,
  getAreaRegionDetailApi,
  getAreaRegionListApi,
  saveAreaRegionApi
} from '@/api/lad/area'
import { cloneShapes } from '@/api/lad/area/areaStore'
import type { AreaRegion, AreaRegionType, AreaShape, AreaShapeType } from '@/api/lad/area/types'
import { buildAreaPaintItems, type RegionShapeRef } from './areaShapeGeometry'
import { applyReadoutField, buildShapeReadout } from './areaShapeReadout'
import AreaGisMap from './components/AreaGisMap.vue'
import { BaseButton } from '@/components/Button'
import { ContentDetailWrap } from '@/components/ContentDetailWrap'
import {
  AREA_ALTITUDE_DEFAULT,
  AREA_ALTITUDE_MAX,
  AREA_ALTITUDE_MIN,
  AREA_REGION_TYPE_OPTIONS,
  CLIP_PRIORITY_MAX,
  CLIP_PRIORITY_MIN,
  defaultAlarmForType,
  defaultClipPriorityForType,
  defaultColorForType,
  regionTypeLabel
} from './areaConstants'
import {
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElColorPicker
} from 'element-plus'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Icon } from '@/components/Icon'

defineOptions({ name: 'LadAreaEdit' })

const route = useRoute()
const { push, go } = useRouter()

const loading = ref(false)
const saveLoading = ref(false)
const recordId = ref('')
const drawTool = ref<AreaShapeType | null>(null)
const gisMapRef = ref<InstanceType<typeof AreaGisMap>>()
const siteOptions = ref<AreaRegion[]>([])

const isCreateMode = computed(() => route.name === 'LadAreaAdd')
const pageTitle = computed(() => (isCreateMode.value ? '新增区域' : '编辑区域'))

const form = ref({
  siteCode: '',
  name: '',
  parentId: null as string | null,
  regionType: 'warning' as AreaRegionType,
  clipPriority: 40,
  altitude: AREA_ALTITUDE_DEFAULT,
  alarmEnabled: true,
  color: defaultColorForType('warning'),
  shapes: [] as AreaShape[]
})

const DRAFT_REGION_ID = '__draft__'

/** 默认隐藏其他区域；开启后把已保存区域一并交给叠加渲染，按优先级叠放并做空间对照。 */
const showOtherRegions = ref(false)

const otherRegions = computed(() => siteOptions.value.filter((site) => site.id !== recordId.value))

const paintRegionRefs = computed<RegionShapeRef[]>(() => {
  const draftId = recordId.value || DRAFT_REGION_ID
  const refs: RegionShapeRef[] = [
    {
      regionId: draftId,
      label: form.value.name.trim() ? `当前区域：${form.value.name.trim()}` : '当前区域（草稿）',
      regionType: form.value.regionType,
      clipPriority: form.value.clipPriority,
      color: form.value.color,
      shapes: form.value.shapes.slice(0, 1)
    }
  ]
  if (showOtherRegions.value) {
    otherRegions.value.forEach((site) => {
      refs.push({
        regionId: site.id,
        label: `${site.name}（${site.siteCode}）· ${regionTypeLabel(site.regionType)}`,
        regionType: site.regionType,
        clipPriority: site.clipPriority,
        color: site.color,
        shapes: site.shapes.slice(0, 1)
      })
    })
  }
  return refs
})

const canvasPaintItems = computed(() =>
  buildAreaPaintItems(paintRegionRefs.value, {
    highlightRegionId: recordId.value || DRAFT_REGION_ID
  })
)

/** 内部会议决定：新增/编辑区域的「绘制数据」读数区暂不展示；保留读数与数值录入能力，改为 true 即可恢复。 */
const SHOW_SHAPE_READOUT = false

/** 当前范围图形的绘制数据读数，随绘制/拖拽实时更新。 */
const shapeReadout = computed(() => buildShapeReadout(form.value.shapes[0] ?? null))

async function toggleOtherRegions() {
  showOtherRegions.value = !showOtherRegions.value
  await nextTick()
  gisMapRef.value?.fitZones()
}

function resetFormForNew(type: AreaRegionType = 'warning') {
  recordId.value = ''
  form.value = {
    siteCode: '',
    name: '',
    parentId: null,
    regionType: type,
    clipPriority: defaultClipPriorityForType(type),
    altitude: AREA_ALTITUDE_DEFAULT,
    alarmEnabled: defaultAlarmForType(type),
    color: defaultColorForType(type),
    shapes: []
  }
}

function applyDetail(data: AreaRegion) {
  recordId.value = data.id
  form.value = {
    siteCode: data.siteCode,
    name: data.name,
    parentId: data.parentId,
    regionType: data.regionType,
    clipPriority: data.clipPriority,
    altitude: data.altitude,
    alarmEnabled: data.alarmEnabled,
    color: data.color,
    shapes: cloneShapes(data.shapes.slice(0, 1))
  }
}

async function loadPage() {
  drawTool.value = null
  loading.value = true
  try {
    const siteRes = await getAreaRegionListApi({ pageIndex: 1, pageSize: 500 })
    siteOptions.value = siteRes.data.list
    if (isCreateMode.value) {
      resetFormForNew('warning')
      return
    }
    const id = route.params.id as string
    const res = await getAreaRegionDetailApi(id)
    applyDetail(res.data)
  } catch {
    ElMessage.error('区域不存在或已删除')
    push('/lad/area/list')
  } finally {
    loading.value = false
  }
}

function syncShapeColors(color: string) {
  form.value.shapes = form.value.shapes.map((shape) => ({ ...shape, color }))
}

function onRegionTypeChange(type: AreaRegionType) {
  form.value.clipPriority = defaultClipPriorityForType(type)
  form.value.alarmEnabled = defaultAlarmForType(type)
  form.value.color = defaultColorForType(type)
  syncShapeColors(form.value.color)
}

function onColorChange(color: string | null) {
  if (!color) return
  form.value.color = color
  syncShapeColors(color)
}

function onParentIdChange(value: string | number | undefined) {
  form.value.parentId = value ? String(value) : null
}

function setTool(tool: AreaShapeType) {
  drawTool.value = drawTool.value === tool ? null : tool
}

function finishPolygonDraw() {
  gisMapRef.value?.finishPolygon()
  drawTool.value = null
}

function onMapDrawn() {
  drawTool.value = null
}

function onShapesUpdate(shapes: AreaShape[]) {
  form.value.shapes = shapes.slice(-1)
}

function clearShapes() {
  form.value.shapes = []
}

/** 绘制数据数值录入兜底：反算示意坐标后写回图形，触发地图与读数重算。 */
async function onReadoutFieldChange(key: string, value: number | null | undefined) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return
  const shape = form.value.shapes[0]
  if (!shape) return
  form.value.shapes = [applyReadoutField(shape, key, value)]
  await nextTick()
  gisMapRef.value?.fitZones()
}

function goList() {
  push('/lad/area/list')
}

async function saveRegion() {
  if (!form.value.siteCode.trim()) {
    ElMessage.warning('请输入区域编号')
    return
  }
  if (!form.value.name.trim()) {
    ElMessage.warning('请输入区域名称')
    return
  }
  if (!form.value.shapes.length) {
    ElMessage.warning('请至少绘制一个范围图形')
    return
  }
  saveLoading.value = true
  try {
    const res = await saveAreaRegionApi({
      id: recordId.value || undefined,
      siteCode: form.value.siteCode.trim(),
      name: form.value.name.trim(),
      parentId: form.value.parentId,
      regionType: form.value.regionType,
      clipPriority: form.value.clipPriority,
      altitude: form.value.altitude,
      alarmEnabled: form.value.alarmEnabled,
      color: form.value.color,
      shapes: cloneShapes(form.value.shapes.slice(0, 1))
    })
    ElMessage.success(isCreateMode.value ? '新增成功' : '保存成功')
    if (isCreateMode.value) {
      await push(`/lad/area/edit/${res.data.id}`)
    } else {
      applyDetail(res.data)
    }
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '保存失败')
  } finally {
    saveLoading.value = false
  }
}

async function removeCurrent() {
  if (!recordId.value) {
    goList()
    return
  }
  try {
    await ElMessageBox.confirm(`确认删除区域「${form.value.name}」吗？`, '删除确认', {
      type: 'warning'
    })
  } catch {
    return
  }
  await deleteAreaRegionApi(recordId.value)
  ElMessage.success('已删除')
  goList()
}

onMounted(loadPage)

watch(
  () => `${String(route.name)}|${route.params.id}`,
  () => {
    loadPage()
  }
)
</script>

<template>
  <ContentDetailWrap v-loading="loading" :title="pageTitle">
    <template #header>
      <BaseButton type="primary" :loading="saveLoading" @click="saveRegion">保存</BaseButton>
      <BaseButton v-if="!isCreateMode" type="danger" @click="removeCurrent">删除</BaseButton>
      <BaseButton @click="go(-1)">返回</BaseButton>
    </template>

    <div class="area-edit-layout">
      <aside class="area-edit-sidebar">
        <div class="area-edit-panel__title">区域配置</div>
        <p class="area-edit-tip">维护区域层级与区域属性，并在右侧地图绘制当前区域范围。</p>
        <ElForm label-position="top" class="area-edit-form">
          <ElFormItem label="区域编号" required>
            <ElInput v-model="form.siteCode" placeholder="请输入区域编号" clearable />
          </ElFormItem>
          <ElFormItem label="区域名称" required>
            <ElInput v-model="form.name" placeholder="请输入区域名称" clearable />
          </ElFormItem>
          <ElFormItem label="上级区域">
            <ElSelect
              :model-value="form.parentId ?? undefined"
              class="w-100%"
              clearable
              filterable
              placeholder="请选择上级区域"
              @update:model-value="onParentIdChange"
            >
              <ElOption
                v-for="site in siteOptions.filter((item) => item.id !== recordId)"
                :key="site.id"
                :label="`${site.name}（${site.siteCode}）`"
                :value="site.id"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="区域类型" required>
            <ElSelect
              v-model="form.regionType"
              class="w-100%"
              filterable
              @change="onRegionTypeChange(form.regionType)"
            >
              <ElOption
                v-for="o in AREA_REGION_TYPE_OPTIONS"
                :key="o.value"
                :label="o.label"
                :value="o.value"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="区域高度（m）" required>
            <ElInputNumber
              v-model="form.altitude"
              :min="AREA_ALTITUDE_MIN"
              :max="AREA_ALTITUDE_MAX"
              :step="10"
              class="w-100%"
            />
            <p class="area-field-tip"> 区域的管控高度上限，单位 m。 </p>
          </ElFormItem>
          <ElFormItem label="区域优先级" required>
            <ElInputNumber
              v-model="form.clipPriority"
              :min="CLIP_PRIORITY_MIN"
              :max="CLIP_PRIORITY_MAX"
              class="w-100%"
            />
            <p class="area-field-tip"> 数值越大越优先显示；重叠时高优先级区域绘制在上层。 </p>
          </ElFormItem>
          <ElFormItem label="区域颜色" required>
            <div class="area-color-field">
              <ElColorPicker
                :model-value="form.color"
                show-alpha
                color-format="rgb"
                @update:model-value="onColorChange"
              />
              <span class="area-color-field__value">{{ form.color }}</span>
            </div>
            <p class="area-field-tip"
              >用于地图范围填充色；切换区域类型时将恢复为默认色，可再手动调整。</p
            >
          </ElFormItem>
          <ElFormItem label="范围绘制">
            <div class="area-draw-toolbar" role="toolbar" aria-label="范围绘制工具">
              <button
                type="button"
                class="area-draw-tool"
                :class="{ 'is-active': drawTool === 'rect' }"
                @click="setTool('rect')"
              >
                <Icon icon="vi-ep:crop" :size="20" class="area-draw-tool__icon" />
                <span class="area-draw-tool__label">矩形</span>
              </button>
              <button
                type="button"
                class="area-draw-tool"
                :class="{ 'is-active': drawTool === 'circle' }"
                @click="setTool('circle')"
              >
                <Icon icon="vi-ant-design:aim-outlined" :size="20" class="area-draw-tool__icon" />
                <span class="area-draw-tool__label">圆形</span>
              </button>
              <button
                type="button"
                class="area-draw-tool"
                :class="{ 'is-active': drawTool === 'polygon' }"
                @click="setTool('polygon')"
              >
                <Icon icon="vi-ep:edit-pen" :size="20" class="area-draw-tool__icon" />
                <span class="area-draw-tool__label">多边形</span>
              </button>
            </div>
          </ElFormItem>
          <div v-if="drawTool === 'polygon'" class="area-polygon-actions mb-12px">
            <BaseButton type="primary" size="small" @click="finishPolygonDraw">完成绘制</BaseButton>
            <BaseButton size="small" @click="gisMapRef?.cancelPolygon()">取消</BaseButton>
          </div>
          <div class="area-edit-actions">
            <BaseButton @click="clearShapes">清空图形</BaseButton>
          </div>
        </ElForm>

        <section v-if="SHOW_SHAPE_READOUT" class="area-readout" aria-label="绘制数据">
          <div class="area-edit-panel__title">绘制数据</div>
          <p v-if="!shapeReadout" class="area-readout__empty">
            尚未绘制范围图形。选择上方工具并在右侧地图绘制后，此处可查看并精确录入坐标与尺寸。
          </p>
          <template v-else>
            <div class="area-readout__row">
              <span class="area-readout__label">图形类型</span>
              <span class="area-readout__value">{{ shapeReadout.typeLabel }}</span>
            </div>
            <div class="area-readout__fields">
              <div v-for="f in shapeReadout.fields" :key="f.key" class="area-readout__field">
                <span class="area-readout__label">{{ f.label }}</span>
                <div class="area-readout__control">
                  <ElInputNumber
                    :model-value="f.value"
                    :min="f.min"
                    :max="f.max"
                    :precision="f.precision"
                    :step="f.step"
                    :controls="false"
                    size="small"
                    class="w-100%"
                    @change="onReadoutFieldChange(f.key, $event)"
                  />
                  <span class="area-readout__unit">{{ f.unit }}</span>
                </div>
              </div>
            </div>
          </template>
        </section>
      </aside>

      <section class="area-edit-map-pane">
        <div class="area-edit-map-head">
          <span class="area-edit-panel__title">范围绘制</span>
          <div class="area-edit-map-actions">
            <BaseButton
              :type="showOtherRegions ? 'primary' : 'default'"
              size="small"
              @click="toggleOtherRegions"
            >
              <Icon :icon="showOtherRegions ? 'vi-ep:hide' : 'vi-ep:view'" :size="14" />
              {{ showOtherRegions ? '隐藏其他区域' : '显示其他区域' }}
            </BaseButton>
          </div>
        </div>
        <AreaGisMap
          ref="gisMapRef"
          :paint-items="canvasPaintItems"
          :shapes="form.shapes"
          :active-color="form.color"
          :tool="drawTool"
          @update:shapes="onShapesUpdate"
          @drawn="onMapDrawn"
        />
      </section>
    </div>
  </ContentDetailWrap>
</template>

<style scoped lang="less">
.area-edit-layout {
  display: flex;
  gap: 16px;
  align-items: stretch;
  height: calc(100vh - 220px);
  min-height: 520px;
}

.area-edit-sidebar {
  flex: 0 0 320px;
  width: 320px;
  padding: 14px 16px;
  overflow-y: auto;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--el-border-radius-base);
}

.area-edit-map-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 14px 16px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--el-border-radius-base);
}

.area-edit-panel__title {
  font-size: 14px;
  font-weight: 600;
}

.area-edit-tip {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
}

.area-edit-map-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.area-edit-map-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.area-edit-map-pane :deep(.area-gis-map) {
  flex: 1;
  width: 100%;
  height: auto;
  min-height: 0;
}

.area-edit-map-pane :deep(.area-gis-map__container) {
  min-height: 0;
}

.area-field-tip {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--el-text-color-secondary);
}

.area-color-field {
  display: flex;
  align-items: center;
  gap: 10px;
}

.area-color-field__value {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  word-break: break-all;
}

.area-draw-toolbar {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  width: 100%;
}

.area-draw-tool {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 64px;
  padding: 10px 6px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
  color: var(--el-text-color-regular);
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;

  &:hover {
    border-color: var(--el-color-primary-light-5);
    background: var(--el-color-primary-light-9);
  }

  &.is-active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
    box-shadow: 0 0 0 1px var(--el-color-primary-light-7);
  }
}

.area-draw-tool__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.area-draw-tool__label {
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
}

.area-polygon-actions {
  display: flex;
  gap: 8px;
}

.area-edit-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.area-edit-form :deep(.el-form-item) {
  margin-bottom: 14px;
}

.area-readout {
  margin-top: 4px;
  padding-top: 14px;
  border-top: 1px dashed var(--el-border-color);
}

.area-readout__empty {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.area-readout__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  font-size: 12px;
}

.area-readout__label {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}

.area-readout__value {
  font-variant-numeric: tabular-nums;
  text-align: right;
  word-break: break-all;
  color: var(--el-text-color-primary);
}

.area-readout__fields {
  max-height: 300px;
  margin-top: 10px;
  overflow-y: auto;
}

.area-readout__field {
  padding: 6px 0;
  border-bottom: 1px dashed var(--el-border-color-lighter);
}

.area-readout__field .area-readout__label {
  display: block;
  margin-bottom: 4px;
}

.area-readout__control {
  display: flex;
  align-items: center;
  gap: 8px;
}

.area-readout__unit {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

@media (max-width: 1100px) {
  .area-edit-layout {
    flex-direction: column;
    height: auto;
  }

  .area-edit-sidebar {
    flex: none;
    width: 100%;
    overflow-y: visible;
  }

  .area-edit-map-pane :deep(.area-gis-map) {
    height: 520px;
  }
}
</style>
