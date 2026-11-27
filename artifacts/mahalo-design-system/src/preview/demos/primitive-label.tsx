import * as React from "react";import {useState} from "react";
import * as C from "../../components/ui/primitive-label";
import {Button as PB} from "../../components/ui/primitive-button";
import {Btn} from "../../components/ui/buttons";import {inputCls} from "../../components/ui/form-fields";
import {Plus,Info,Layers,Inbox} from "lucide-react";import {Section,Frame} from "../foundations";

export default function Demo(){const [value,setValue]=useState("one"),[checked,setChecked]=useState(false),[number,setNumber]=useState(35),[query,setQuery]=useState(""),[open,setOpen]=useState(false),[page,setPage]=useState(1),[notice,setNotice]=useState("Local demonstration; no backend connected"),[date,setDate]=useState<Date|undefined>(new Date(2026,0,15));return <div data-story="primitive-label"><p className="mb-5 text-xs leading-6 text-muted-foreground">2 source consumers recorded. This is the source primitive API, not a replacement for the product kit.</p><Section title="label"><Frame><div className="space-y-3"><C.Label htmlFor="label-example">Display name</C.Label><input id="label-example" className={inputCls} placeholder="Label activates this input"/></div></Frame></Section><p role="status" className="mt-6 text-xs text-muted-foreground">{notice}</p></div>}
