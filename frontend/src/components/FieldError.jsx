import Icon from './Icon'

function FieldError({ id, message }) {
  if (!message) return null

  return (
    <div id={id} className="field-error-msg is-visible">
      <Icon name="alert" size={13} /> {message}
    </div>
  )
}

export default FieldError

