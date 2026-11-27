import {useState} from "react";
import {Frame,Section} from "../foundations";
import {usePaged,Pager,useShowMore,ShowMore,PagedList} from "../../components/ui/pagination";
const items=Array.from({length:24},(_,i)=>"Example item "+(i+1));
function Demo(){const pg=usePaged(items,5),more=useShowMore(items);return <><Section title="Client-side paging"><Frame><ul className="space-y-2 text-sm">{pg.slice.map(item=><li key={item}>{item}</li>)}</ul><Pager {...pg}/></Frame></Section><Section title="Progressive disclosure"><Frame><p className="text-sm">{more.visible.length} of {items.length} items visible</p><ShowMore {...more}/></Frame></Section><Section title="Render-prop list"><Frame><PagedList items={items.slice(0,6)} pageSize={3} render={item=><p className="mb-2 text-sm" key={item}>{item}</p>} testid="render-list"/></Frame></Section></>}

export default function FamilyStory(){return <div data-story="pagination"><Demo/></div>}
