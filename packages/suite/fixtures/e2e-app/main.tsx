import { render } from '@solidjs/web'
import { AsyncChildren, AsyncComboboxChildren } from '../async-children'
import { E2eApp } from './app'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('E2E fixture document is missing #root')
// Open popups would join the other fixtures' layer stack, so these get a page of their own.
const asyncChildren = new URLSearchParams(location.search).has('asyncChildren')
render(
  () =>
    asyncChildren ? (
      <>
        <AsyncChildren />
        <AsyncComboboxChildren />
      </>
    ) : (
      <E2eApp />
    ),
  root
)
