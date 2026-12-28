import { Accordion, CheckboxGroup, Field, ToggleGroup } from '@xenon-ui/solid'

/** SSR fixture for accordion associations, checkbox-group labels, and toggle-group items. */
export function GroupSsrFixture() {
  return (
    <main>
      <Accordion defaultValue="one" collapsible>
        <Accordion.Item value="one">
          <Accordion.Trigger>Server section</Accordion.Trigger>
          <Accordion.Panel>Server panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion>
      <CheckboxGroup aria-label="Server choices" defaultValue={['one']}>
        <Field>
          <Field.Label>First choice</Field.Label>
          <CheckboxGroup.Item value="one" />
        </Field>
        <Field>
          <Field.Label>Second choice</Field.Label>
          <CheckboxGroup.Item as="button" value="two" />
        </Field>
      </CheckboxGroup>
      <button type="button">Before toggles</button>
      <ToggleGroup aria-label="Native toggles">
        <ToggleGroup.Item value="left">Left</ToggleGroup.Item>
        <ToggleGroup.Item value="center" disabled>
          Center
        </ToggleGroup.Item>
        <ToggleGroup.Item value="right">Right</ToggleGroup.Item>
      </ToggleGroup>
      <ToggleGroup aria-label="Generic toggles" defaultValue="top">
        <ToggleGroup.Item as="div" value="top">
          Top
        </ToggleGroup.Item>
        <ToggleGroup.Item as="div" value="middle" disabled>
          Middle
        </ToggleGroup.Item>
        <ToggleGroup.Item as="div" value="bottom">
          Bottom
        </ToggleGroup.Item>
      </ToggleGroup>
      <button type="button">After toggles</button>
    </main>
  )
}
