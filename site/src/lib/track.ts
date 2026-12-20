import { chapterById, courseById, tracks, type ChapterInfo, type CourseInfo, type TrackInfo } from './deck'
import { courseProgress } from './progress'

/**
 * Learning tracks (學程, `tracks/<id>.yaml`): ordered stages of chapters taken from several courses.
 * A chapter that is not on the site yet, and every `soon` item, shows as 準備中 and is skipped by navigation.
 */
export type TrackItem =
  | { kind: 'chapter', course: CourseInfo, ch: ChapterInfo }
  | { kind: 'soon', label: string, course?: CourseInfo, courseId: string, note: string }

/** `choice`: stages with the same non-empty choice are alternatives (e.g. A 線 / B 線); the student takes one */
export interface TrackStage { title: string, desc: string, choice: string, items: TrackItem[] }

const byId = new Map(tracks.map(t => [t.id, t]))
export const trackById = (id: unknown) => (typeof id === 'string' ? byId.get(id) : undefined)

const resolved = new Map<string, TrackStage[]>()
export function trackStages(t: TrackInfo): TrackStage[] {
  let stages = resolved.get(t.id)
  if (stages) return stages
  stages = t.stages.map(st => ({
    title: st.title,
    desc: st.desc,
    choice: st.choice ?? '',
    items: st.items.map((it): TrackItem => {
      if ('soon' in it) return { kind: 'soon', label: it.soon, course: courseById(it.course), courseId: it.course, note: it.note }
      const course = courseById(it.course)
      const ch = course && chapterById(course.id, it.ch)
      if (course && ch) return { kind: 'chapter', course, ch }
      return { kind: 'soon', label: `${course?.short ?? it.course} ${it.ch.replace('ch', 'Ch ')}`, course, courseId: it.course, note: '尚未放進網站' }
    }),
  }))
  resolved.set(t.id, stages)
  return stages
}

type ChapterItem = Extract<TrackItem, { kind: 'chapter' }>
/** chapters of the track in order, with the stage they belong to */
export function trackChapters(t: TrackInfo): (ChapterItem & { stage: number })[] {
  return trackStages(t).flatMap((st, si) => st.items.filter((i): i is ChapterItem => i.kind === 'chapter').map(i => ({ ...i, stage: si })))
}

/** slides reached in the chapters of these items */
function itemsDone(items: TrackItem[]) {
  return items.reduce((n, i) => n + (i.kind === 'chapter' ? chapterDone(i.course.id, i.ch) : 0), 0)
}

/**
 * The stage taken in each choice group: the one holding `at` (the chapter being viewed), else the one
 * with the most slides seen, else the first. Returns the indices of the stages on the student's path.
 */
export function pathStages(t: TrackInfo, at?: { course: string, ch: string }): number[] {
  const stages = trackStages(t)
  const holds = (st: TrackStage) => !!at && st.items.some(i => i.kind === 'chapter' && i.course.id === at.course && i.ch.id === at.ch)
  const picked = new Map<string, number>()
  stages.forEach((st, si) => {
    if (!st.choice) return
    const cur = picked.get(st.choice)
    if (cur === undefined || (!holds(stages[cur]) && (holds(st) || itemsDone(st.items) > itemsDone(stages[cur].items)))) picked.set(st.choice, si)
  })
  return stages.map((_, si) => si).filter(si => !stages[si].choice || picked.get(stages[si].choice) === si)
}

/** chapters on the student's path (one stage per choice group), in order */
export function trackRoute(t: TrackInfo, at?: { course: string, ch: string }) {
  const keep = new Set(pathStages(t, at))
  return trackChapters(t).filter(i => keep.has(i.stage))
}

/** the stages of the track counted the way a student takes them (a choice group counts once) */
export function stageCount(t: TrackInfo) {
  return t.stages.filter((st, i) => !st.choice || t.stages[i - 1]?.choice !== st.choice).length
}

/** where a chapter sits in the track (all stages, alternatives included), or -1 */
export const trackIndexOf = (t: TrackInfo, course: string, ch: string) =>
  trackChapters(t).findIndex(i => i.course.id === course && i.ch.id === ch)

/** the chapter `offset` steps away on the student's path (only chapters that are on the site) */
export function trackNeighbor(t: TrackInfo, course: string, ch: string, offset: number) {
  const list = trackRoute(t, { course, ch })
  const at = list.findIndex(i => i.course.id === course && i.ch.id === ch)
  return at < 0 ? undefined : list[at + offset]
}

/** slides seen / total for one chapter, from the course's own progress */
export function chapterDone(course: string, ch: ChapterInfo) {
  const seen = courseProgress(course).seen[ch.id]
  return seen === undefined ? 0 : Math.min(ch.count, seen + 1)
}
export const chapterFinished = (course: string, ch: ChapterInfo) => chapterDone(course, ch) >= ch.count

/** percentage of the slides of these chapters that were reached */
export function itemsPct(items: TrackItem[]) {
  let done = 0
  let total = 0
  for (const i of items) {
    if (i.kind !== 'chapter') continue
    done += chapterDone(i.course.id, i.ch)
    total += i.ch.count
  }
  return total ? Math.round(done / total * 100) : 0
}

/** progress of the whole track: only the chosen stage of each choice group counts */
export function trackPct(t: TrackInfo) {
  const stages = trackStages(t)
  return itemsPct(pathStages(t).flatMap(si => stages[si].items))
}

/** 「繼續學程」: the first chapter on the student's path that is not finished */
export function nextUnfinished(t: TrackInfo) {
  return trackRoute(t).find(i => !chapterFinished(i.course.id, i.ch))
}
