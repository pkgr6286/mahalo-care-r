import * as React from "react";import {useState} from "react";
import * as C from "../../components/ui/primitive-separator";
import {Button as PB} from "../../components/ui/primitive-button";
import {Btn} from "../../components/ui/buttons";import {inputCls} from "../../components/ui/form-fields";
import {Plus,Info,Layers,Inbox} from "lucide-react";import {Section,Frame} from "../foundations";

export default function Demo(){const [value,setValue]=useState("one"),[checked,setChecked]=useState(false),[number,setNumber]=useState(35),[query,setQuery]=useState(""),[open,setOpen]=useState(false),[page,setPage]=useState(1),[notice,setNotice]=useState("Local demonstration; no backend connected"),[date,setDate]=useState<Date|undefined>(new Date(2026,0,15));return <div data-story="primitive-separator"><p className="mb-5 text-xs leading-6 text-muted-foreground">4 source consumers recorded. This is the source primitive API, not a replacement for the product kit.</p><Section title="separator"><Frame><p className="text-sm">Horizontal separation</p><C.Separator className="my-5"/><div className="flex h-8 items-center gap-4 text-sm"><span>Overview</span><C.Separator orientation="vertical"/><span>Details</span></div></Frame></Section><p role="status" className="mt-6 text-xs text-muted-foreground">{notice}</p></div>}
