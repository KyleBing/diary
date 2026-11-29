<template>
    <PageHeader title="剧本">
        <template #after-title>
            <div class="sp-list-filters" v-if="!isLoading && list.length > 0">
                <input class="sp-list-search" v-model.trim="keyword" type="text" placeholder="搜索剧名、类型、梗概">
                <div class="sp-list-status">
                    <div :class="['sp-list-status-item', {active: statusActive === null}]" @click="statusActive = null">
                        全部<span class="count">{{ list.length }}</span>
                    </div>
                    <div v-for="item in statusList" :key="item.status"
                         :class="['sp-list-status-item', {active: statusActive === item.status}]"
                         @click="statusActive = item.status">
                        {{ item.status || '未设置' }}<span class="count">{{ item.count }}</span>
                    </div>
                </div>
            </div>
        </template>
        <TabIcon icon="文件" title="导入 Fountain / TXT" @click="refImportInput?.click()"/>
        <TabIcon icon="添加" title="新建剧本" @click="createNew"/>
    </PageHeader>
    <input ref="refImportInput" class="sp-list-import" type="file" accept=".fountain,.txt,.spmd,text/plain" @change="onImportFile">

    <MenuPanelContainer>
        <div v-if="isLoading" class="pt-8 pb-8">
            <Loading :loading="isLoading"/>
        </div>
        <template v-else>
            <div class="sp-card-list" v-if="listFiltered.length > 0">
                <div class="sp-card" v-for="item in listFiltered" :key="item.id" @click="openEdit(item)">
                    <div class="sp-card-cover">
                        <div class="sp-card-title">{{ item.title }}</div>
                        <div class="sp-card-author" v-if="item.author">编剧 {{ item.author }}</div>
                    </div>
                    <div class="sp-card-body">
                        <div class="sp-card-tags">
                            <span :class="['sp-card-status', `status-${item.status}`]" v-if="item.status">{{ item.status }}</span>
                            <span class="sp-card-genre" v-if="item.genre">{{ item.genre }}</span>
                        </div>
                        <div class="sp-card-logline">{{ item.logline || '还没有一句话梗概' }}</div>
                        <div class="sp-card-meta">
                            {{ item.scene_count }} 场 · {{ item.word_count }} 字 · {{ (item.date_modify || '').slice(0, 16) }}
                        </div>
                    </div>
                    <div class="sp-card-actions" @click.stop>
                        <span class="sp-card-btn" @click="openRead(item)">阅读</span>
                        <span class="sp-card-btn" @click="openEdit(item)">编辑</span>
                        <span class="sp-card-btn" @click="duplicate(item)">复制</span>
                        <span class="sp-card-btn danger" @click="remove(item)">删除</span>
                    </div>
                </div>
            </div>
            <div v-else class="sp-list-tip">
                <template v-if="list.length === 0">
                    <p>还没有剧本</p>
                    <p>点击右上角 “+” 新建，或导入 Fountain / TXT 文件</p>
                    <p class="sp-list-tip-desc">支持「角色：台词」的中文写法，自动排版成标准剧本格式，可打印或导出 PDF</p>
                </template>
                <p v-else>没有符合条件的剧本</p>
            </div>
        </template>
    </MenuPanelContainer>
</template>

<script lang="ts" setup>
import {computed, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import Loading from "@/components/Loading.vue";
import TabIcon from "@/components/TabIcon.vue";
import PageHeader from "@/framework/pageHeader/PageHeader.vue";
import MenuPanelContainer from "@/framework/MenuPanelContainer.vue";
import screenplayApi from "@/api/screenplayApi.ts";
import {popMessage} from "@/utility.ts";
import {emptyScreenplayForm, ScreenplayEntity, ScreenplayStatus} from "@/view/Screenplay/Screenplay.ts";
import {analyzeScreenplay, parseFountainFile, parseScreenplay} from "@/view/Screenplay/screenplayParser.ts";

const router = useRouter()
const isLoading = ref(false)
const list = ref<ScreenplayEntity[]>([])
const keyword = ref('')
const statusActive = ref<ScreenplayStatus | null>(null)   // null 表示全部
const refImportInput = ref<HTMLInputElement>()

onMounted(() => {
    isLoading.value = true
    getList()
})

// 获取剧本列表
function getList() {
    screenplayApi
        .list()
        .then(res => {
            list.value = res.data || []
            if (statusActive.value !== null && !statusList.value.some(item => item.status === statusActive.value)) {
                statusActive.value = null
            }
        })
        .finally(() => isLoading.value = false)
}

// 按状态分组计数
const statusList = computed(() => {
    const map = new Map<ScreenplayStatus, number>()
    list.value.forEach(item => map.set(item.status || '', (map.get(item.status || '') || 0) + 1))
    const order = ['构思', '大纲', '初稿', '修改', '定稿', '']
    return Array.from(map.entries())
        .map(([status, count]) => ({status, count}))
        .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
})

const listFiltered = computed(() => {
    const key = keyword.value.toLowerCase()
    return list.value.filter(item => {
        if (statusActive.value !== null && (item.status || '') !== statusActive.value) return false
        if (!key) return true
        return [item.title, item.author, item.genre, item.logline].some(text => (text || '').toLowerCase().includes(key))
    })
})

function createNew() {
    router.push({name: 'ScreenplayEdit'})
}

function openEdit(item: ScreenplayEntity) {
    router.push({name: 'ScreenplayEdit', params: {id: item.id}})
}

function openRead(item: ScreenplayEntity) {
    router.push({name: 'ScreenplayRead', params: {id: item.id}})
}

function duplicate(item: ScreenplayEntity) {
    screenplayApi
        .duplicate({id: item.id})
        .then(() => {
            popMessage('success', '已复制')
            getList()
        })
}

function remove(item: ScreenplayEntity) {
    if (!window.confirm(`确定删除剧本「${item.title}」吗？删除后无法恢复。`)) return
    screenplayApi
        .delete({id: item.id})
        .then(() => {
            popMessage('success', '已删除')
            getList()
        })
}

// 导入文件后直接新建一个剧本
function onImportFile(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    file.text().then(text => {
        const {meta, content} = parseFountainFile(text)
        const stats = analyzeScreenplay(parseScreenplay(content))
        const form = {
            ...emptyScreenplayForm(),
            title: meta.title || file.name.replace(/\.[^.]+$/, '') || '导入的剧本',
            author: meta.author || '',
            genre: meta.genre || '',
            logline: meta.logline || '',
            contact: meta.contact || '',
            status: '初稿' as ScreenplayStatus,
            content,
            word_count: stats.words,
            scene_count: stats.scenes.length,
        }
        return screenplayApi.add(form)
    }).then(res => {
        if (!res) return
        popMessage('success', '导入成功')
        router.push({name: 'ScreenplayEdit', params: {id: (res.data as { id: number }).id}})
    })
}
</script>

<style lang="scss" scoped>
@use "sass:color" as color;
@use "../../scss/plugin" as *;

.sp-list-import{
    display: none;
}
.sp-list-filters{
    flex-grow: 1;
    min-width: 0;
    margin: 0 10px;
    display: flex;
    align-items: center;
    gap: 10px;
}
.sp-list-search{
    flex-shrink: 0;
    width: 180px;
    height: 30px;
    padding: 0 12px;
    font-size: $fz-small;
    color: white;
    background-color: color.adjust(white, $alpha: -0.88);
    border-radius: $radius-mobile;
    &::placeholder{
        color: color.adjust(white, $alpha: -0.55);
    }
    &:focus{
        box-shadow: 0 0 0 1px $color-main;
    }
}
.sp-list-status{
    flex-grow: 1;
    min-width: 0;
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
    &::-webkit-scrollbar{
        display: none;
    }
}
.sp-list-status-item{
    flex-shrink: 0;
    padding: 0 12px;
    height: 28px;
    line-height: 28px;
    font-size: $fz-small;
    color: color.adjust(white, $alpha: -0.3);
    background-color: color.adjust(white, $alpha: -0.92);
    border-radius: 14px;
    cursor: pointer;
    user-select: none;
    .count{
        margin-left: 4px;
        opacity: 0.6;
    }
    &.active{
        color: $text-title;
        background-color: $color-main;
    }
}

.sp-card-list{
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 18px;
}
.sp-card{
    display: flex;
    flex-direction: column;
    background-color: white;
    border-radius: $radius-pc;
    overflow: hidden;
    cursor: pointer;
    text-align: left;
    transition: transform .2s, box-shadow .2s;
    &:hover{
        transform: translateY(-2px);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
        .sp-card-actions{
            opacity: 1;
        }
    }
}
// 封面模拟剧本标题页
.sp-card-cover{
    height: 130px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0 16px;
    background: linear-gradient(180deg, #fffdf6, #f6f1e3);
    border-bottom: 1px solid #ece4cf;
    font-family: "Courier Prime", "Courier New", "Songti SC", "STSong", "SimSun", serif;
    .sp-card-title{
        max-width: 100%;
        font-size: 20px;
        font-weight: bold;
        color: #222;
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .sp-card-author{
        margin-top: 10px;
        font-size: $fz-small + 1;
        color: #777;
    }
}
.sp-card-body{
    flex-grow: 1;
    padding: 12px 14px 6px;
}
.sp-card-tags{
    display: flex;
    gap: 6px;
    min-height: 20px;
}
.sp-card-status, .sp-card-genre{
    padding: 0 8px;
    line-height: 20px;
    font-size: $fz-tiny + 1;
    border-radius: 10px;
    color: $text-subtitle;
    background-color: $bg-light;
}
.sp-card-status{
    &.status-构思{ background-color: #e3f2fd; color: #1565c0; }
    &.status-大纲{ background-color: #ede7f6; color: #5e35b1; }
    &.status-初稿{ background-color: #fff8e1; color: #b26b00; }
    &.status-修改{ background-color: #fce4ec; color: #c2185b; }
    &.status-定稿{ background-color: #e8f5e9; color: #2e7d32; }
}
.sp-card-logline{
    margin-top: 8px;
    font-size: $fz-small + 1;
    line-height: 1.6;
    color: $text-content;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-height: 2 * 1.6em;
}
.sp-card-meta{
    margin-top: 8px;
    font-size: $fz-tiny + 1;
    color: $text-label;
}
.sp-card-actions{
    display: flex;
    justify-content: flex-end;
    gap: 4px;
    padding: 6px 10px 10px;
    opacity: 0.5;
    transition: opacity .2s;
}
.sp-card-btn{
    padding: 2px 10px;
    font-size: $fz-small;
    color: $text-subtitle;
    border-radius: 6px;
    cursor: pointer;
    &:hover{
        background-color: $bg-light;
        color: $text-title;
    }
    &.danger:hover{
        color: $red;
        background-color: color.adjust($red, $alpha: -0.9);
    }
}

.sp-list-tip{
    padding: 60px 20px;
    text-align: center;
    color: color.adjust(white, $alpha: -0.3);
    line-height: 2;
    .sp-list-tip-desc{
        font-size: $fz-small;
        color: color.adjust(white, $alpha: -0.55);
    }
}

@media (max-width: $grid-separate-width-sm) {
    .sp-list-filters{
        display: none;
    }
    .sp-card-actions{
        opacity: 1;
    }
}

@media (prefers-color-scheme: dark) {
    .sp-card{
        background-color: #2c2c2e;
    }
    .sp-card-logline{
        color: #ddd;
    }
    .sp-card-btn:hover{
        background-color: #3a3a3c;
        color: white;
    }
}
</style>
