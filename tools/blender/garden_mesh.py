"""Small mesh builder for the garden. Drawing coordinates are east, height, south."""
import math
import bpy
from mathutils import Vector


def linear(rgb):
    return tuple(((v/255+.055)/1.055)**2.4 if v>10 else v/3294.6 for v in rgb)


def tint(a, b, factor):
    return tuple(x+(y-x)*factor for x,y in zip(a,b))


def material(name, roughness, image=None, alpha=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.use_backface_culling=False
    graph=m.node_tree
    shader=graph.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=roughness
    color=graph.nodes.new('ShaderNodeVertexColor')
    color.layer_name='COLOR_0'
    if image is None:
        graph.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    else:
        tex=graph.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(image),check_existing=True)
        tex.image.pack()
        multiply=graph.nodes.new('ShaderNodeMixRGB')
        multiply.blend_type='MULTIPLY'
        multiply.inputs[0].default_value=1
        graph.links.new(tex.outputs['Color'],multiply.inputs[1])
        graph.links.new(color.outputs['Color'],multiply.inputs[2])
        graph.links.new(multiply.outputs[0],shader.inputs['Base Color'])
        if alpha:
            mask=graph.nodes.new('ShaderNodeMath')
            mask.operation='GREATER_THAN'
            mask.inputs[1].default_value=.27
            graph.links.new(tex.outputs['Alpha'],mask.inputs[0])
            graph.links.new(mask.outputs[0],shader.inputs['Alpha'])
    return m


class Surface:
    def __init__(self):
        self.coords=[]
        self.colors=[]
        self.uv=[]
        self.faces=[]

    def vertex(self, p, color=(1,1,1), uv=(0,0)):
        self.coords.append((p[0],-p[2],p[1]))
        self.colors.append((*color,1))
        self.uv.append(uv)
        return len(self.coords)-1

    def grid(self, cols, rows, sample, reverse=False):
        first=len(self.coords)
        for j in range(rows+1):
            for i in range(cols+1):
                self.vertex(*sample(i/cols,j/rows))
        for j in range(rows):
            for i in range(cols):
                a=first+j*(cols+1)+i
                face=(a,a+1,a+cols+2,a+cols+1)
                self.faces.append(tuple(reversed(face)) if reverse else face)

    def tube(self, points, radii, color, sides=9, bark=False):
        pts=[Vector(p) for p in points]
        first=len(self.coords)
        length=0
        for j,(p,r) in enumerate(zip(pts,radii)):
            axis=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
            if not j:
                cross=axis.orthogonal().normalized()
            else:
                cross=(cross-axis*cross.dot(axis)).normalized()
                length+=(pts[j]-pts[j-1]).length
            other=axis.cross(cross)
            for i in range(sides+1):
                a=math.tau*i/sides
                rib=1+.038*math.cos(5*a+j*.27) if bark else 1
                v=p+(math.cos(a)*cross+math.sin(a)*other)*r*rib
                value=color(j,a) if callable(color) else color
                self.vertex(v,value,(i/sides*max(.29,math.tau*r/.68),length/.88))
            if j:
                for i in range(sides):
                    n=first+(j-1)*(sides+1)+i
                    self.faces.append((n,n+1,n+sides+2,n+sides+1))

    def finish(self, group, name, mat, smooth=True):
        if not self.faces:
            return None
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.coords,[],self.faces)
        data.materials.append(mat)
        data.update()
        data.polygons.foreach_set('use_smooth',[smooth]*len(data.polygons))
        data.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='POINT')
        color=data.color_attributes['COLOR_0']
        color.data.foreach_set('color',[v for c in self.colors for v in c])
        uv=data.uv_layers.new(name='Surface grain')
        uv.data.foreach_set('uv',[c for face in self.faces for vert in face for c in self.uv[vert]])
        obj=bpy.data.objects.new(name,data)
        group.objects.link(obj)
        return obj
