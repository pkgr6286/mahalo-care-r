import {MiniDialog,Section,Frame} from "../foundations";
function DialogDemo(){return <>
 <Section title="Review without losing context" eyebrow="Original Radix implementation"><Frame><p className="mb-5 max-w-lg text-xs leading-6 text-muted-foreground">The dialog starts closed. Open it to inspect the product’s serif heading, warm surface, translucent blurred overlay, close action and native focus behavior.</p><MiniDialog/></Frame></Section>
 <Section title="Behaviors to inspect"><Frame><ul className="list-inside list-disc space-y-3 text-xs leading-6 text-muted-foreground"><li>Focus moves inside the dialog when it opens.</li><li>Tab and Shift+Tab stay inside the modal.</li><li>Escape, overlay click, Cancel and the close button dismiss it.</li><li>Focus returns to the trigger after dismissal.</li><li>The title and description are provided to assistive technology.</li></ul><p className="mt-5 text-xs leading-6 text-muted-foreground">Root, Trigger, Portal, Overlay, Content, Header, Footer, Title, Description and Close retain their source exports. The donor keeps the Radix dependency rather than rebuilding a visually similar modal.</p></Frame></Section>
 </>;}

export default function FamilyStory(){return <div data-story="dialog"><DialogDemo/></div>}
