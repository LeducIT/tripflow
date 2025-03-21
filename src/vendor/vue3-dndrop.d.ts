declare module 'vue3-dndrop' {
  import { DefineComponent } from 'vue'

  export interface DragResult {
    removedIndex: number | null
    addedIndex: number | null
    payload?: any
  }

  export interface ContainerProps {
    orientation?: 'horizontal' | 'vertical'
    behaviour?: 'move' | 'copy' | 'drop-zone'
    tag?: string
    groupName?: string
    lockAxis?: string
    dragHandleSelector?: string
    nonDragAreaSelector?: string
    dragBeginDelay?: number
    animationDuration?: number
    autoScrollEnabled?: boolean
    dragClass?: string
    dropClass?: string
    removeOnDropOut?: boolean
    dropPlaceholder?: {
      showOnTop?: boolean
      className?: string
      animationDuration?: number
      createElement?: (params: any) => HTMLElement
    }
    getChildPayload?: (index: number) => any
    shouldAnimateDrop?: (sourceContainerOptions: any, payload: any) => boolean
    shouldAcceptDrop?: (sourceContainerOptions: any, payload: any) => boolean
    getGhostParent?: () => HTMLElement
  }

  export const Container: DefineComponent<ContainerProps>

  export interface DraggableProps {
    tag?: string
  }

  export const Draggable: DefineComponent<DraggableProps>

  export function applyDrag(arr: any[], dragResult: DragResult): any[]
} 