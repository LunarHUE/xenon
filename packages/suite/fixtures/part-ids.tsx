import { Accordion, Collapsible, Tabs } from '@xenon-ui/solid'

/** SSR fixture whose tabs, accordion and collapsible parts mix author and generated IDs. */
export function PartIdsFixture() {
  return (
    <main>
      <Tabs defaultValue="account">
        <Tabs.List aria-label="Settings">
          <Tabs.Tab id="account-tab" value="account">
            Account
          </Tabs.Tab>
          <Tabs.Tab value="billing">Billing</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel id="account-panel" value="account">
          Account settings
        </Tabs.Panel>
        <Tabs.Panel value="billing">Billing settings</Tabs.Panel>
      </Tabs>
      <Accordion defaultValue="shipping" collapsible forceMount>
        <Accordion.Item value="shipping">
          <Accordion.Trigger id="shipping-trigger">Shipping</Accordion.Trigger>
          <Accordion.Panel id="shipping-panel">Ships today</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="returns">
          <Accordion.Trigger>Returns</Accordion.Trigger>
          <Accordion.Panel>Free returns</Accordion.Panel>
        </Accordion.Item>
      </Accordion>
      <Collapsible defaultOpen>
        <Collapsible.Trigger id="details-trigger">Details</Collapsible.Trigger>
        <Collapsible.Content id="details-content">More details</Collapsible.Content>
      </Collapsible>
    </main>
  )
}
