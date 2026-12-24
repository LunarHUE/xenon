import { VirtualList } from '@xenon-ui/solid/virtual-list'

/** A matching server estimate should preserve all thirteen buttons through hydration. */
export function VirtualListFixture() {
  return (
    <VirtualList
      count={1000}
      size={32}
      initialViewportSize={320}
      overscan={3}
      style={{ height: '320px' }}
    >
      <VirtualList.Viewport>
        {(item) => (
          <VirtualList.Item item={item}>
            <button>Record {item.index}</button>
          </VirtualList.Item>
        )}
      </VirtualList.Viewport>
    </VirtualList>
  )
}
