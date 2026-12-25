import{w as d,g as x,d as l}from"./main-CUpuU2op.js";const f={name:"local-uniform-bit",vertex:{header:`

            struct LocalUniforms {
                uTransformMatrix:mat3x3<f32>,
                uColor:vec4<f32>,
                uRound:f32,
            }

            @group(1) @binding(0) var<uniform> localUniforms : LocalUniforms;
        `,main:`
            vColor *= localUniforms.uColor;
            modelMatrix *= localUniforms.uTransformMatrix;
        `,end:`
            if(localUniforms.uRound == 1)
            {
                vPosition = vec4(roundPixels(vPosition.xy, globalUniforms.uResolution), vPosition.zw);
            }
        `}},v={...f,vertex:{...f.vertex,header:f.vertex.header.replace("group(1)","group(2)")}},h={name:"local-uniform-bit",vertex:{header:`

            uniform mat3 uTransformMatrix;
            uniform vec4 uColor;
            uniform float uRound;
        `,main:`
            vColor *= uColor;
            modelMatrix = uTransformMatrix;
        `,end:`
            if(uRound == 1.)
            {
                gl_Position.xy = roundPixels(gl_Position.xy, uResolution);
            }
        `}},g={name:"texture-bit",vertex:{header:`

        struct TextureUniforms {
            uTextureMatrix:mat3x3<f32>,
        }

        @group(2) @binding(2) var<uniform> textureUniforms : TextureUniforms;
        `,main:`
            uv = (textureUniforms.uTextureMatrix * vec3(uv, 1.0)).xy;
        `},fragment:{header:`
            @group(2) @binding(0) var uTexture: texture_2d<f32>;
            @group(2) @binding(1) var uSampler: sampler;


        `,main:`
            outColor = textureSample(uTexture, uSampler, vUV);
        `}},T={name:"texture-bit",vertex:{header:`
            uniform mat3 uTextureMatrix;
        `,main:`
            uv = (uTextureMatrix * vec3(uv, 1.0)).xy;
        `},fragment:{header:`
        uniform sampler2D uTexture;


        `,main:`
            outColor = texture(uTexture, vUV);
        `}};function S(n,i){for(const r in n.attributes){const o=n.attributes[r],a=i[r];a?(o.format??(o.format=a.format),o.offset??(o.offset=a.offset),o.instance??(o.instance=a.instance)):o.format||d(`Attribute ${r} is not present in the shader, but is present in the geometry. Unable to infer attribute details.`)}b(n)}function b(n){const{buffers:i,attributes:r}=n,o={},a={};for(const s in i){const e=i[s];o[e.uid]=0,a[e.uid]=0}for(const s in r){const e=r[s];o[e.buffer.uid]+=x(e.format).stride}for(const s in r){const e=r[s];e.stride??(e.stride=o[e.buffer.uid]),e.start??(e.start=a[e.buffer.uid]),a[e.buffer.uid]+=x(e.format).stride}}const m=[];m[l.NONE]=void 0;m[l.DISABLED]={stencilWriteMask:0,stencilReadMask:0};m[l.RENDERING_MASK_ADD]={stencilFront:{compare:"equal",passOp:"increment-clamp"},stencilBack:{compare:"equal",passOp:"increment-clamp"}};m[l.RENDERING_MASK_REMOVE]={stencilFront:{compare:"equal",passOp:"decrement-clamp"},stencilBack:{compare:"equal",passOp:"decrement-clamp"}};m[l.MASK_ACTIVE]={stencilWriteMask:0,stencilFront:{compare:"equal",passOp:"keep"},stencilBack:{compare:"equal",passOp:"keep"}};m[l.INVERSE_MASK_ACTIVE]={stencilWriteMask:0,stencilFront:{compare:"not-equal",passOp:"keep"},stencilBack:{compare:"not-equal",passOp:"keep"}};function U(n,i,r,o,a,s){const e=r*o;let u=Math.max(0,n),p=0;for(i=Math.min(i,e*a);u<i;){const t=s[p++],c=i-u;t.x=u%r,t.y=Math.floor(u/r)%o,t.z=Math.floor(u/e),t.width=r,t.height=1,t.depthOrArrayLayers=1,t.x>0||c<r?t.width=Math.min(r-t.x,c):t.y>0||c<e?t.height=Math.min(o-t.y,Math.floor(c/r)):(t.height=o,t.depthOrArrayLayers=Math.floor(c/e)),u+=t.width*t.height*t.depthOrArrayLayers}return p}export{m as G,f as a,h as b,T as c,S as e,U as g,v as l,g as t};
