import * as React from "react";import {useState} from "react";
import * as C from "../../components/ui/primitive-skeleton";
import {Button as PB} from "../../components/ui/primitive-button";
import {Btn} from "../../components/ui/buttons";import {inputCls} from "../../components/ui/form-fields";
import {Plus,Info,Layers,Inbox} from "lucide-react";import {Section,Frame} from "../foundations";

export default function Demo(){const [value,setValue]=useState("one"),[checked,setChecked]=useState(false),[number,setNumber]=useState(35),[query,setQuery]=useState(""),[open,setOpen]=useState(false),[page,setPage]=useState(1),[notice,setNotice]=useState("Local demonstration; no backend connected"),[date,setDate]=useState<Date|undefined>(new Date(2026,0,15));return <div data-story="primitive-skeleton"><p className="mb-5 text-xs leading-6 text-muted-foreground">1 source consumers recorded. This is the source primitive API, not a replacement for the product kit.</p><Section title="skeleton"><Frame><div className="flex items-center gap-4"><C.Skeleton className="size-12 rounded-full"/><div className="flex-1 space-y-2"><C.Skeleton className="h-4 w-2/3"/><C.Skeleton className="h-3 w-1/2"/></div></div></Frame></Section><p role="status" className="mt-6 text-xs text-muted-foreground">{notice}</p></div>}
