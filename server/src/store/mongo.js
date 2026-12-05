/* MongoDB store (Mongoose). Same interface as the JSON-file store. */
import mongoose from 'mongoose';

// queries only ever match plain values: an object like {$ne: ''} from a request can't sneak in an operator
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

const opts = {versionKey:false, minimize:false};
const Media = mongoose.model('Media', new mongoose.Schema({
  id:{type:String, required:true, unique:true},
  title:String, category:String, type:{type:String, enum:['image', 'gif', 'video']},
  url:String,          // samples (hosted elsewhere)
  file:String,         // uploads: file name inside server/uploads
  blob:Boolean,        // uploads kept in Vercel Blob (url is the blob's address)
  // quick previews made when uploading: a small picture (poster frame for films) and a tiny blurred one
  thumbUrl:String, thumbFile:String, lqip:String, w:Number, h:Number,
  frame:mongoose.Schema.Types.Mixed, // how it sits in its homepage card ({fit} or {x, y, z}); null = automatic
  name:String, size:Number, mime:String,
  inGallery:{type:Boolean, default:true}, order:{type:Number, index:true}, added:Number,
}, opts));
const Request = mongoose.model('Request', new mongoose.Schema({
  id:{type:String, required:true, unique:true},
  kind:String,         // 'message' for the contact form; booking requests have none
  date:{type:String, index:true}, name:String, phone:String, email:String, event:String, note:String,
  status:{type:String, enum:['pending', 'approved', 'declined'], default:'pending'},
  created:Number, cover:{type:String, enum:['full', 'half']}, from:String, to:String,
}, opts));
const Meta = mongoose.model('Meta', new mongoose.Schema({key:{type:String, required:true, unique:true}, value:mongoose.Schema.Types.Mixed}, opts));

const NO_ID = {_id:0};

export function mongoStore(uri) {
  return {
    kind:'mongodb',
    // a serverless function may be reused: connect once and keep the connection
    async init() {
      if (mongoose.connection.readyState !== 1) await mongoose.connect(uri, {serverSelectionTimeoutMS:10000});
      await Promise.all([Media.init(), Request.init(), Meta.init()]);
    },

    listMedia: () => Media.find({}, NO_ID).sort({order:1}).lean(),
    getMedia: id => Media.findOne({id}, NO_ID).lean(),
    async insertMedia(it) { await Media.create(it); return it; },
    updateMedia: (id, patch) => Media.findOneAndUpdate({id}, {$set:patch}, {new:true, projection:NO_ID}).lean(),
    deleteMedia: id => Media.findOneAndDelete({id}, {projection:NO_ID}).lean(),
    async setOrder(ids) { if (ids.length) await Media.bulkWrite(ids.map((id, order) => ({updateOne:{filter:{id}, update:{$set:{order}}}}))); },

    async getMeta(key) { const m = await Meta.findOne({key}).lean(); return m ? m.value : null; },
    async setMeta(key, value) { await Meta.updateOne({key}, {$set:{value}}, {upsert:true}); },

    listRequests: () => Request.find({}, NO_ID).sort({created:1}).lean(),
    async insertRequest(r) { await Request.create(r); return r; },
    updateRequest: (id, patch) => Request.findOneAndUpdate({id}, {$set:patch}, {new:true, projection:NO_ID}).lean(),
    async deleteRequest(id) { return (await Request.deleteOne({id})).deletedCount > 0; },

    async clearAll() { await Promise.all([Media.deleteMany({}), Request.deleteMany({}), Meta.deleteMany({})]); },
  };
}
