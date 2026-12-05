import sys
from PIL import Image
d='assets/sprites/spitter/'; CW,CH=220,132
def sheet(name,frames,out,cols=4,z=1):
    s=Image.open(d+name+'.png'); rows=(len(frames)+cols-1)//cols; W=Image.new('RGBA',(cols*CW,rows*CH),(34,30,34,255))
    for i,f in enumerate(frames):
        c=s.crop((f*CW,0,(f+1)*CW,CH)); W.alpha_composite(c,((i%cols)*CW,(i//cols)*CH))
    if z!=1: W=W.resize((W.width*z,W.height*z),Image.NEAREST)
    W.save(out)
name=sys.argv[1]; fr=[int(x) for x in sys.argv[2].split(',')]; sheet(name,fr,sys.argv[3])
