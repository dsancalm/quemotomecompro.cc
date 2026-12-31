import { CLUTTERED, toFiles } from './podium';

/** Fotos sin versión grande en las que se ve lo mismo, o una matrícula borrada. Solo las usa la ficha. */
const SMALL = toFiles(
  `aprilia-dorsoduro750 aprilia-mana850 aprilia-redrose125 aprilia-rs4125 aprilia-rs457
  aprilia-rsv4 aprilia-rsv4rf aprilia-rxv450 aprilia-shiver750 aprilia-srmax300
  aprilia-tuareg660 aprilia-tuareg660rally aprilia-tuono457 aprilia-tuonov4 benelli-752s
  benelli-bkx125s benelli-bkx300s benelli-leoncino125 benelli-leoncino800trail
  benelli-leoncinobobber400 benelli-tnt125 benelli-tornado550 benelli-trek1130amazonas
  benelli-trk902stradale benelli-trk902xplorer bimota-db1 bimota-tesih2 bimota-yb8 bmw-hp4
  bmw-k1300s bmw-k1600gtl bmw-r100rs bmw-r1100rs bmw-r1150rrockster bmw-r1200r-2006 bmw-r1200rt
  bmw-r80gs bmw-s1000rr-2009 brammo-empulse buell-lightningxb12s cagiva-raptor1000
  cagiva-raptor650 cfmoto-675srr daelim-roadwin125 ducati-1098 ducati-1098r ducati-1198s
  ducati-1199panigales ducati-1199superleggera ducati-749s ducati-750ss ducati-848 ducati-848evo
  ducati-888sp ducati-899panigale ducati-900ss ducati-desertx ducati-desmo450eds
  ducati-desmosedicirr ducati-diavel ducati-hypermotard698mono ducati-hypermotard796
  ducati-monster1100evo ducati-monster1200 ducati-monster1200s ducati-multistrada1000
  ducati-multistrada1200 ducati-multistrada1260pikespeak ducati-panigalev4
  ducati-panigalev4-2018 ducati-panigalev4r ducati-panigalev4sp ducati-panigalev4sp2
  ducati-sportclassic ducati-st3 ducati-streetfighter ducati-streetfighterv4s
  ducati-streetfighterv4sp2 gasgas-ec gasgas-ec300 gasgas-ec300-2015
  gilera-stalker harleydavidson-heritageclassic harleydavidson-iron883 harleydavidson-roadglide
  harleydavidson-x440 honda-adv125 honda-cb600fhornet honda-cb750nighthawk honda-cbf1000f
  honda-cbr1000f honda-cbr125r-2011 honda-cbr250f honda-cbr600rr honda-cbr900rrfireblade-1992
  honda-clr honda-crf250l honda-ctx700 honda-msx125grom honda-nc700x honda-nsr250r
  honda-nt650vdeauville honda-nt700vdeauville honda-vfr750r honda-vfr800xcrossrunner
  honda-vtx1800 honda-wn7 honda-xr650l honda-xr650r husqvarna-norden901 husqvarna-nuda900r
  husqvarna-te250 italjet-dragster300 kawasaki-1000gtr kawasaki-gpz600r kawasaki-klx250
  kawasaki-ninja250r kawasaki-ninja500-1987 kawasaki-ninjah2 kawasaki-ninjazx6r kawasaki-vn1500
  kawasaki-vn1600classic kawasaki-vn900 kawasaki-z650rs kawasaki-zephyr1100 kawasaki-zxr750r
  kawasaki-zzr1400 keeway-superlight125 kove-800xgt kove-800xrally ktm-1050adventure ktm-250exc
  ktm-640lc4 ktm-690duke-2012 ktm-690enduro ktm-690smc ktm-790duke ktm-890duke ktm-990superduke
  kymco-agility125 kymco-agilitys125 kymco-dink150 kymco-xciting400 laverda-750
  laverda-750sformula lifan-e4 macbor-rockster410 malaguti-drakon125 mondial-piega1000
  morbidelli-t1002vx morbidelli-t125 motoguzzi-1200sport motoguzzi-griso-2007 motoguzzi-norge
  motoguzzi-norge-2006 motoguzzi-v100mandellos motoguzzi-v11sport motoguzzi-v7special-2021
  motoguzzi-v85strada motoguzzi-v85tttravel motomorini-calibro motomorini-xcape1200
  motomorini-xcape700 mvagusta-brutale1000rs-2021 mvagusta-brutale1090 mvagusta-dragsterr
  mvagusta-f3rr mvagusta-f41000-2004 mvagusta-f4750 mvagusta-lxporioli mvagusta-rivale800
  mvagusta-rush-2024 mvagusta-superveloce1000 ossa-tr280i peugeot-metropolis400 piaggio-fly
  piaggio-mymoover125 qjmotor-fort350 qjmotor-srk125s qjmotor-srt800x qjmotor-srv125 quadro-qv3
  rieju-xplora557 royalenfield-classic350 royalenfield-shotgun650 sachs-madass
  suzuki-bandit1200s-1996 suzuki-bandit650-2005 suzuki-gs500f suzuki-gsx650f suzuki-gsxr600-2006
  suzuki-hayabusa suzuki-intruder1400 suzuki-intruder1500lc suzuki-rmz250 sym-adxtg400
  sym-combiz125 sym-joymaxgts300 sym-maxsymtl sym-ttlbt508 sym-wolf125
  triumph-bonnevillespeedmaster triumph-daytona660 triumph-daytona955i triumph-rocket3r
  triumph-rocketiiiroadster triumph-scrambler1200xe triumph-speedtriplers triumph-tiger1050
  triumph-tigersport660 tvs-apacherr310 vertigo-combat300 victory-crosscountrytour voge-300r
  volta-bcn voxan-blackmagic yamaha-enticer yamaha-fz750 yamaha-fzr750r yamaha-gts1000
  yamaha-mt10 yamaha-mt15 yamaha-niken yamaha-pw50 yamaha-tzr250 yamaha-xsr900gp
  yamaha-xv535virago yamaha-xv950 yamaha-yd100 yamaha-ysr50 yamaha-yx600radian yamaha-yz450f
  yamaha-yz450f-2010 yamaha-yzf750r yamaha-yzfr125 yamaha-yzfr6-2003 zontes-703rr`,
);

/** Indica si en la foto se ve algo que no es de la moto. */
export const isCluttered = (file: string) =>
  CLUTTERED.has(file) || SMALL.has(file);
