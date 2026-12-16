import type {ReactNode} from "react";
import {heroStyle} from "./public-design";
export function PublicHero({title,kicker,description,image,children,home=false}:{title:ReactNode;kicker:string;description?:string;image:string;children?:ReactNode;home?:boolean}){
 return <div className={"racing-hero"+(home?" racing-hero-home":"")} style={heroStyle(image)}><div className="racing-hero-inner"><p className="eyebrow">{kicker}</p><h1>{title}</h1>{description&&<p className="hero-description">{description}</p>}{children}</div><div className="hero-stripe" aria-hidden="true"/></div>;
}
export function PhotoLink({title,description,href,image}:{title:string;description:string;href:string;image:string}){
 return <a className="photo-link" href={href} style={heroStyle(image)}><div><h2>{title}</h2><p>{description}</p><span className="photo-link-action">Explore <span aria-hidden="true">→</span></span></div></a>
}
